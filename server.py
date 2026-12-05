"""MediaHub Pro backend server using Python 3.12 standard library."""

from __future__ import annotations

import gzip
import html
import json
import mimetypes
import os
import re
import smtplib
import sqlite3
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from email.message import EmailMessage
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from db import BASE_DIR, UPLOADS_DIR, get_db_connection, init_db, utc_now
from security import (
    MAX_UPLOAD_BYTES,
    SESSION_TTL_SECONDS,
    RateLimiter,
    generate_session_token,
    hash_password,
    hash_token,
    validate_upload,
    verify_password,
)

PORT = int(os.environ.get("PORT", "8787"))
HOST = os.environ.get("HOST", "0.0.0.0" if "PORT" in os.environ else "127.0.0.1")

PUBLIC_DIR = BASE_DIR / "public"
VALID_POST_TYPES = frozenset({"message", "blog", "photo", "video", "audio", "youtube"})
VALID_VISIBILITIES = frozenset({"public", "private"})
VALID_STATUSES = frozenset({"published", "draft"})
SPA_ROUTES = frozenset({
    "/", "/articles", "/blog", "/photos", "/videos", "/audio", "/updates",
    "/explore", "/my-posts", "/bookmarks", "/notifications", "/settings",
    "/admin", "/about", "/contact", "/search", "/privacy", "/terms", "/owner-login",
})


def load_env_file(env_path: Path) -> None:
    """Load key=value pairs from .env if present without overriding existing env vars."""
    if not env_path.is_file():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value
CHUNK_SIZE = 64 * 1024

EXTRA_MIME_TYPES = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".m4a": "audio/mp4",
    ".mov": "video/quicktime",
    ".mp3": "audio/mpeg",
    ".mp4": "video/mp4",
    ".ogg": "audio/ogg",
    ".svg": "image/svg+xml",
    ".txt": "text/plain; charset=utf-8",
    ".wav": "audio/wav",
    ".webm": "video/webm",
    ".webp": "image/webp",
    ".xml": "application/xml; charset=utf-8",
}
for ext, mime in EXTRA_MIME_TYPES.items():
    mimetypes.add_type(mime, ext)

YOUTUBE_ID_RE = re.compile(
    r"(?:youtube\.com/(?:watch\?(?:.*&)?v=|shorts/|embed/)|youtu\.be/)([A-Za-z0-9_-]{11})"
)
RANGE_RE = re.compile(r"^bytes=(\d*)-(\d*)$")
USERNAME_RE = re.compile(r"^[a-zA-Z0-9_]{3,24}$")
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")

RATE_LIMITER = RateLimiter()


def safe_resolve(base_dir: Path, relative_path: str) -> Path | None:
    """Resolve a URL sub-path inside base_dir, rejecting path traversal."""
    cleaned = urllib.parse.unquote(relative_path).lstrip("/\\")
    if not cleaned:
        return None
    base_resolved = base_dir.resolve()
    try:
        candidate = (base_resolved / cleaned).resolve()
    except (OSError, ValueError):
        return None
    if not candidate.is_relative_to(base_resolved) or candidate == base_resolved:
        return None
    return candidate


def guess_content_type(path: Path) -> str:
    """Determine Content-Type for a file path."""
    ext = path.suffix.lower()
    if ext in EXTRA_MIME_TYPES:
        return EXTRA_MIME_TYPES[ext]
    guessed, _ = mimetypes.guess_type(str(path))
    return guessed or "application/octet-stream"


def sanitize_filename(raw_name: str) -> str:
    """Sanitize an uploaded filename and prefix it with a short UUID."""
    base_name = Path(urllib.parse.unquote(raw_name)).name
    safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", base_name).strip("._")
    if not safe_name:
        safe_name = "file"
    short_id = uuid.uuid4().hex[:8]
    return f"{short_id}_{safe_name}"


def extract_youtube_id(url: str) -> str | None:
    """Extract a YouTube video ID from watch, youtu.be, shorts, or embed URLs."""
    match = YOUTUBE_ID_RE.search(url.strip())
    return match.group(1) if match else None


def fetch_youtube_info(video_id: str) -> dict[str, str]:
    """Fetch YouTube oEmbed metadata with an offline fallback."""
    oembed_url = (
        "https://www.youtube.com/oembed?url="
        f"https://www.youtube.com/watch?v={urllib.parse.quote(video_id)}&format=json"
    )
    title = f"YouTube Video ({video_id})"
    author = "YouTube"
    req = urllib.request.Request(oembed_url, headers={"User-Agent": "MediaHubPro/2.0"})
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
            title = payload.get("title") or title
            author = payload.get("author_name") or author
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError):
        pass

    return {
        "video_id": video_id,
        "title": title,
        "author": author,
        "thumbnail": f"https://img.youtube.com/vi/{video_id}/hqdefault.jpg",
        "embed_url": f"https://www.youtube.com/embed/{video_id}",
    }


def serialize_user(row: sqlite3.Row, include_email: bool = False) -> dict[str, Any]:
    """Serialize a user row without ever exposing password_hash."""
    data: dict[str, Any] = {
        "id": row["id"],
        "username": row["username"],
        "display_name": row["display_name"],
        "bio": row["bio"],
        "avatar_color": row["avatar_color"],
        "role": row["role"],
        "is_banned": bool(row["is_banned"]),
        "created_at": row["created_at"],
    }
    if include_email:
        data["email"] = row["email"]
    return data


class MediaHubHandler(BaseHTTPRequestHandler):
    """HTTP request handler for MediaHub Pro."""

    protocol_version = "HTTP/1.1"

    def log_message(self, format: str, *args: object) -> None:  # noqa: A002
        print(f"[{self.log_date_time_string()}] {self.address_string()} - {format % args}")

    def send_security_headers(self) -> None:
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "SAMEORIGIN")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header(
            "Content-Security-Policy",
            "default-src 'self'; "
            "img-src 'self' data: blob: https://img.youtube.com https://i.ytimg.com; "
            "media-src 'self' blob:; "
            "frame-src https://www.youtube.com https://www.youtube-nocookie.com; "
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
            "font-src 'self' https://fonts.gstatic.com; "
            "script-src 'self';",
        )

    def _client_ip(self) -> str:
        forwarded = self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
        return forwarded or self.client_address[0]

    def _check_rate_limit(self, bucket: str, limit: int, window: int) -> bool:
        allowed, retry_after = RATE_LIMITER.check(f"{bucket}:{self._client_ip()}", limit, window)
        if not allowed:
            self.send_json(
                HTTPStatus.TOO_MANY_REQUESTS,
                {"error": "Rate limit exceeded. Please try again shortly."},
                extra_headers={"Retry-After": str(retry_after)},
            )
            return False
        return True

    def _accepts_gzip(self) -> bool:
        return "gzip" in self.headers.get("Accept-Encoding", "").lower()

    def send_json(
        self,
        status: int,
        data: object,
        extra_headers: dict[str, str] | None = None,
    ) -> None:
        raw = json.dumps(data).encode("utf-8")
        use_gzip = len(raw) > 512 and self._accepts_gzip()
        body = gzip.compress(raw) if use_gzip else raw

        self.send_response(status)
        self.send_security_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        if use_gzip:
            self.send_header("Content-Encoding", "gzip")
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def send_text(self, status: int, content_type: str, text: str) -> None:
        body = text.encode("utf-8")
        self.send_response(status)
        self.send_security_headers()
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def send_error_json(self, status: int, message: str) -> None:
        self.send_json(status, {"error": message})

    def read_json_body(self, max_bytes: int = 1_048_576) -> dict[str, Any] | None:
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Invalid Content-Length")
            return None
        if content_length <= 0 or content_length > max_bytes:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Invalid or oversized request body")
            return None
        raw = self.rfile.read(content_length)
        try:
            parsed = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Invalid JSON payload")
            return None
        if not isinstance(parsed, dict):
            self.send_error_json(HTTPStatus.BAD_REQUEST, "JSON body must be an object")
            return None
        return parsed

    def get_current_user(self) -> sqlite3.Row | None:
        cookie_hdr = self.headers.get("Cookie", "")
        if not cookie_hdr:
            return None
        cookie = SimpleCookie()
        try:
            cookie.load(cookie_hdr)
        except Exception:  # noqa: BLE001
            return None
        morsel = cookie.get("mh_session")
        if not morsel or not morsel.value:
            return None

        token_h = hash_token(morsel.value)
        now_ts = int(time.time())
        with get_db_connection() as conn:
            row = conn.execute(
                """
                SELECT u.*
                FROM sessions s
                JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = ? AND s.expires_at > ?
                """,
                (token_h, now_ts),
            ).fetchone()
            if row and row["is_banned"]:
                return None
            return row

    def require_user(self) -> sqlite3.Row | None:
        user = self.get_current_user()
        if not user:
            self.send_error_json(HTTPStatus.UNAUTHORIZED, "Authentication required")
            return None
        return user

    def require_admin(self) -> sqlite3.Row | None:
        user = self.require_user()
        if not user:
            return None
        if user["role"] != "admin":
            self.send_error_json(HTTPStatus.FORBIDDEN, "Admin access required")
            return None
        return user

    def serve_file(
        self,
        file_path: Path,
        support_range: bool = False,
        cache_public: bool = False,
        status_override: int | None = None,
    ) -> None:
        if not file_path.is_file():
            self.send_error_json(HTTPStatus.NOT_FOUND, "File not found")
            return

        file_size = file_path.stat().st_size
        content_type = guess_content_type(file_path)
        range_header = self.headers.get("Range") if support_range else None

        start = 0
        end = file_size - 1
        status = status_override or HTTPStatus.OK

        if range_header:
            match = RANGE_RE.match(range_header.strip())
            if not match:
                self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                self.send_header("Content-Range", f"bytes */{file_size}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            start_str, end_str = match.group(1), match.group(2)
            if not start_str and not end_str:
                self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                self.send_header("Content-Range", f"bytes */{file_size}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            if not start_str:
                start = max(0, file_size - int(end_str))
                end = file_size - 1
            else:
                start = int(start_str)
                end = int(end_str) if end_str else file_size - 1

            if file_size == 0 or start >= file_size or start > end or start < 0:
                self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                self.send_header("Content-Range", f"bytes */{file_size}")
                self.send_header("Content-Length", "0")
                self.end_headers()
                return
            end = min(end, file_size - 1)
            status = HTTPStatus.PARTIAL_CONTENT

        content_length = max(0, end - start + 1) if file_size > 0 else 0

        self.send_response(status)
        self.send_security_headers()
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(content_length))
        if cache_public:
            self.send_header("Cache-Control", "no-cache")
        if support_range:
            self.send_header("Accept-Ranges", "bytes")
        if status == HTTPStatus.PARTIAL_CONTENT:
            self.send_header("Content-Range", f"bytes {start}-{end}/{file_size}")
        self.end_headers()

        if content_length == 0:
            return
        try:
            with file_path.open("rb") as f:
                f.seek(start)
                remaining = content_length
                while remaining > 0:
                    chunk = f.read(min(CHUNK_SIZE, remaining))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass

    # --- Routing ---

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path in SPA_ROUTES or re.fullmatch(r"/post/\d+", path):
            self.serve_file(PUBLIC_DIR / "index.html", support_range=False)
            return

        if path == "/robots.txt":
            self.send_text(HTTPStatus.OK, "text/plain; charset=utf-8", "User-agent: *\nAllow: /\nSitemap: /sitemap.xml\n")
            return

        if path == "/sitemap.xml":
            self.handle_sitemap()
            return

        if path.startswith("/public/"):
            target = safe_resolve(PUBLIC_DIR, path[len("/public/"):])
            if target is None:
                self.send_error_json(HTTPStatus.NOT_FOUND, "File not found")
                return
            self.serve_file(target, support_range=False, cache_public=True)
            return

        if path.startswith("/uploads/"):
            target = safe_resolve(UPLOADS_DIR, path[len("/uploads/"):])
            if target is None:
                self.send_error_json(HTTPStatus.NOT_FOUND, "File not found")
                return
            self.serve_file(target, support_range=True, cache_public=True)
            return

        if path == "/api/auth/me":
            user = self.get_current_user()
            self.send_json(HTTPStatus.OK, {"user": serialize_user(user, include_email=True) if user else None})
            return

        if path == "/api/site-config":
            pub_email = os.environ.get("PUBLIC_CONTACT_EMAIL", "owner@mediahub.local").strip()
            wa_num = re.sub(r"[^\d]", "", os.environ.get("PUBLIC_WHATSAPP_NUMBER", "").strip())
            self.send_json(
                HTTPStatus.OK,
                {
                    "owner_only": True,
                    "registration_enabled": False,
                    "public_email": pub_email,
                    "whatsapp_number": wa_num,
                    "whatsapp_url": f"https://wa.me/{wa_num}" if wa_num else "",
                },
            )
            return

        if path == "/api/announcements":
            self.handle_get_announcements(admin_all=False)
            return

        if path == "/api/posts":
            self.handle_get_posts(parsed.query)
            return

        m_post = re.fullmatch(r"/api/posts/(\d+)", path)
        if m_post:
            self.handle_get_single_post(int(m_post.group(1)))
            return

        m_comments = re.fullmatch(r"/api/posts/(\d+)/comments", path)
        if m_comments:
            self.handle_get_comments(int(m_comments.group(1)))
            return

        if path == "/api/notifications":
            self.handle_get_notifications()
            return

        if path == "/api/youtube-info":
            self.handle_youtube_info(parsed.query)
            return

        if path == "/api/admin/overview":
            self.handle_admin_overview()
            return

        if path == "/api/admin/reports":
            self.handle_admin_reports()
            return

        if path == "/api/admin/users":
            self.handle_admin_users()
            return

        if path == "/api/admin/announcements":
            self.handle_get_announcements(admin_all=True)
            return

        if path == "/api/admin/contacts":
            self.handle_admin_contacts()
            return

        if path == "/api/admin/backup":
            self.handle_admin_backup()
            return

        if path.startswith("/api/"):
            self.send_error_json(HTTPStatus.NOT_FOUND, "Endpoint not found")
            return

        # Serve SPA shell with HTTP 404 for unknown page routes (custom 404 page)
        self.serve_file(PUBLIC_DIR / "index.html", support_range=False, status_override=HTTPStatus.NOT_FOUND)

    def _check_same_origin(self) -> bool:
        """Reject cross-origin state-changing requests (CSRF defense-in-depth)."""
        origin = self.headers.get("Origin", "").strip()
        host = (self.headers.get("Host") or "").strip().lower()
        if not origin or not host:
            return True
        parsed_origin = urllib.parse.urlparse(origin)
        origin_host = (parsed_origin.netloc or "").lower()
        if origin_host != host:
            self.send_error_json(HTTPStatus.FORBIDDEN, "Cross-origin request rejected")
            return False
        return True

    def do_POST(self) -> None:
        if not self._check_same_origin():
            return
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/api/auth/register":
            self.send_error_json(HTTPStatus.FORBIDDEN, "Public registration is disabled. Owner-only publishing.")
            return

        if path == "/api/auth/login":
            if self._check_rate_limit("auth", 15, 60):
                self.handle_login()
            return

        if path == "/api/auth/logout":
            self.handle_logout()
            return

        if path == "/api/auth/change-password":
            if self._check_rate_limit("auth", 10, 60):
                self.handle_change_password()
            return

        if path == "/api/upload":
            if self._check_rate_limit("upload", 20, 60):
                self.handle_upload()
            return

        if path == "/api/site-config":
            pub_email = os.environ.get("PUBLIC_CONTACT_EMAIL", "owner@mediahub.local").strip()
            wa_num = re.sub(r"[^\d]", "", os.environ.get("PUBLIC_WHATSAPP_NUMBER", "").strip())
            self.send_json(
                HTTPStatus.OK,
                {
                    "owner_only": True,
                    "registration_enabled": False,
                    "public_email": pub_email,
                    "whatsapp_number": wa_num,
                    "whatsapp_url": f"https://wa.me/{wa_num}" if wa_num else "",
                },
            )
            return

        if path == "/api/announcements":
            self.handle_get_announcements(admin_all=False)
            return

        if path == "/api/posts":
            if self._check_rate_limit("write", 40, 60):
                self.handle_create_post()
            return

        if path == "/api/contact":
            if self._check_rate_limit("contact", 10, 60):
                self.handle_contact_submit()
            return

        if path == "/api/notifications/read":
            self.handle_mark_notifications_read()
            return

        m_like = re.fullmatch(r"/api/posts/(\d+)/like", path)
        if m_like:
            self.handle_toggle_like(int(m_like.group(1)))
            return

        m_bookmark = re.fullmatch(r"/api/posts/(\d+)/bookmark", path)
        if m_bookmark:
            self.handle_toggle_bookmark(int(m_bookmark.group(1)))
            return

        m_comment = re.fullmatch(r"/api/posts/(\d+)/comments", path)
        if m_comment:
            if self._check_rate_limit("write", 40, 60):
                self.handle_create_comment(int(m_comment.group(1)))
            return

        m_report = re.fullmatch(r"/api/posts/(\d+)/report", path)
        if m_report:
            if self._check_rate_limit("write", 20, 60):
                self.handle_report_post(int(m_report.group(1)))
            return

        m_resolve = re.fullmatch(r"/api/admin/reports/(\d+)/resolve", path)
        if m_resolve:
            self.handle_admin_resolve_report(int(m_resolve.group(1)))
            return

        m_ban = re.fullmatch(r"/api/admin/users/(\d+)/toggle-ban", path)
        if m_ban:
            self.handle_admin_toggle_ban(int(m_ban.group(1)))
            return

        m_hide = re.fullmatch(r"/api/admin/posts/(\d+)/toggle-hide", path)
        if m_hide:
            self.handle_admin_toggle_hide(int(m_hide.group(1)))
            return

        if path == "/api/admin/announcements":
            self.handle_admin_create_announcement()
            return

        if path.startswith("/api/"):
            self.send_error_json(HTTPStatus.NOT_FOUND, "Endpoint not found")
            return

        # Serve SPA shell with HTTP 404 for unknown page routes (custom 404 page)
        self.serve_file(PUBLIC_DIR / "index.html", support_range=False, status_override=HTTPStatus.NOT_FOUND)

    def do_PATCH(self) -> None:
        if not self._check_same_origin():
            return
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path == "/api/profile":
            self.handle_update_profile()
            return

        m_post = re.fullmatch(r"/api/posts/(\d+)", path)
        if m_post:
            self.handle_update_post(int(m_post.group(1)))
            return

        m_ann = re.fullmatch(r"/api/admin/announcements/(\d+)", path)
        if m_ann:
            self.handle_admin_toggle_announcement(int(m_ann.group(1)))
            return

        if path.startswith("/api/"):
            self.send_error_json(HTTPStatus.NOT_FOUND, "Endpoint not found")
            return

        # Serve SPA shell with HTTP 404 for unknown page routes (custom 404 page)
        self.serve_file(PUBLIC_DIR / "index.html", support_range=False, status_override=HTTPStatus.NOT_FOUND)

    def do_DELETE(self) -> None:
        if not self._check_same_origin():
            return
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        m_post = re.fullmatch(r"/api/posts/(\d+)", path)
        if m_post:
            self.handle_delete_post(int(m_post.group(1)))
            return

        m_ann = re.fullmatch(r"/api/admin/announcements/(\d+)", path)
        if m_ann:
            self.handle_admin_delete_announcement(int(m_ann.group(1)))
            return

        m_contact = re.fullmatch(r"/api/admin/contacts/(\d+)", path)
        if m_contact:
            self.handle_admin_delete_contact(int(m_contact.group(1)))
            return

        if path.startswith("/api/"):
            self.send_error_json(HTTPStatus.NOT_FOUND, "Endpoint not found")
            return

        # Serve SPA shell with HTTP 404 for unknown page routes (custom 404 page)
        self.serve_file(PUBLIC_DIR / "index.html", support_range=False, status_override=HTTPStatus.NOT_FOUND)

    # --- Handlers: Auth & Profile ---

    def _create_session_cookie(self, conn: sqlite3.Connection, user_id: int) -> str:
        token = generate_session_token()
        expires_at = int(time.time()) + SESSION_TTL_SECONDS
        conn.execute(
            "INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)",
            (hash_token(token), user_id, expires_at, utc_now()),
        )
        return f"mh_session={token}; HttpOnly; SameSite=Lax; Path=/; Max-Age={SESSION_TTL_SECONDS}"

    def handle_register(self) -> None:
        body = self.read_json_body()
        if body is None:
            return
        username = str(body.get("username") or "").strip().lower()
        email = str(body.get("email") or "").strip().lower()
        display_name = str(body.get("display_name") or username).strip()[:40]
        password = str(body.get("password") or "")

        if not USERNAME_RE.match(username):
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Username must be 3-24 letters, numbers, or underscores.")
            return
        if not EMAIL_RE.match(email):
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Please enter a valid email address.")
            return
        if len(password) < 8:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Password must be at least 8 characters.")
            return

        with get_db_connection() as conn:
            existing = conn.execute(
                "SELECT 1 FROM users WHERE username = ? OR email = ?",
                (username, email),
            ).fetchone()
            if existing:
                self.send_error_json(HTTPStatus.CONFLICT, "Username or email is already registered.")
                return

            cursor = conn.execute(
                """
                INSERT INTO users (username, email, display_name, bio, avatar_color, role, password_hash, created_at)
                VALUES (?, ?, ?, ?, ?, 'user', ?, ?)
                """,
                (username, email, display_name or username, "", "#6366f1", hash_password(password), utc_now()),
            )
            user_id = cursor.lastrowid
            cookie_hdr = self._create_session_cookie(conn, user_id)
            conn.commit()
            user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

        self.send_json(
            HTTPStatus.CREATED,
            {"user": serialize_user(user, include_email=True)},
            extra_headers={"Set-Cookie": cookie_hdr},
        )

    def handle_login(self) -> None:
        body = self.read_json_body()
        if body is None:
            return
        identifier = str(body.get("identifier") or body.get("email") or "").strip().lower()
        password = str(body.get("password") or "")
        if not identifier or not password:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Email/username and password are required.")
            return

        with get_db_connection() as conn:
            user = conn.execute(
                "SELECT * FROM users WHERE email = ? OR username = ?",
                (identifier, identifier),
            ).fetchone()
            if not user or not verify_password(password, user["password_hash"]):
                self.send_error_json(HTTPStatus.UNAUTHORIZED, "Invalid credentials.")
                return
            if user["is_banned"]:
                self.send_error_json(HTTPStatus.FORBIDDEN, "This account has been suspended.")
                return
            cookie_hdr = self._create_session_cookie(conn, user["id"])
            conn.commit()

        self.send_json(
            HTTPStatus.OK,
            {"user": serialize_user(user, include_email=True)},
            extra_headers={"Set-Cookie": cookie_hdr},
        )

    def handle_logout(self) -> None:
        cookie_hdr = self.headers.get("Cookie", "")
        if cookie_hdr:
            cookie = SimpleCookie()
            try:
                cookie.load(cookie_hdr)
                morsel = cookie.get("mh_session")
                if morsel and morsel.value:
                    with get_db_connection() as conn:
                        conn.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_token(morsel.value),))
                        conn.commit()
            except Exception:  # noqa: BLE001
                pass
        self.send_json(
            HTTPStatus.OK,
            {"ok": True},
            extra_headers={"Set-Cookie": "mh_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"},
        )

    def handle_update_profile(self) -> None:
        user = self.require_user()
        if not user:
            return
        body = self.read_json_body()
        if body is None:
            return

        display_name = str(body.get("display_name") or user["display_name"]).strip()[:40]
        bio = str(body.get("bio") if body.get("bio") is not None else user["bio"]).strip()[:240]
        avatar_color = str(body.get("avatar_color") or user["avatar_color"]).strip()
        if not display_name:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Display name cannot be empty.")
            return
        if not HEX_COLOR_RE.match(avatar_color):
            avatar_color = user["avatar_color"]

        with get_db_connection() as conn:
            conn.execute(
                "UPDATE users SET display_name = ?, bio = ?, avatar_color = ? WHERE id = ?",
                (display_name, bio, avatar_color, user["id"]),
            )
            conn.commit()
            updated = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        self.send_json(HTTPStatus.OK, {"user": serialize_user(updated, include_email=True)})

    def handle_change_password(self) -> None:
        user = self.require_user()
        if not user:
            return
        body = self.read_json_body()
        if body is None:
            return
        current_pw = str(body.get("current_password") or "")
        new_pw = str(body.get("new_password") or "")
        if not verify_password(current_pw, user["password_hash"]):
            self.send_error_json(HTTPStatus.UNAUTHORIZED, "Current password is incorrect.")
            return
        if len(new_pw) < 8:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "New password must be at least 8 characters.")
            return
        with get_db_connection() as conn:
            conn.execute(
                "UPDATE users SET password_hash = ? WHERE id = ?",
                (hash_password(new_pw), user["id"]),
            )
            conn.commit()
        self.send_json(HTTPStatus.OK, {"ok": True})

    # --- Handlers: Posts & Interactions ---

    def handle_get_posts(self, query_string: str) -> None:
        params = urllib.parse.parse_qs(query_string)
        post_type = params.get("type", [""])[0].strip().lower()
        view = params.get("view", ["dashboard"])[0].strip().lower()
        search_q = params.get("q", [""])[0].strip().lower()
        user = self.get_current_user()
        uid = user["id"] if user else -1
        is_admin = bool(user and user["role"] == "admin")

        if post_type and post_type not in VALID_POST_TYPES:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Invalid type filter")
            return

        if view in {"mine", "bookmarks"} and not user:
            self.send_json(HTTPStatus.OK, {"posts": []})
            return

        where = []
        args: list[Any] = []

        if not is_admin:
            where.append("(p.is_hidden = 0 OR p.user_id = ?)")
            args.append(uid)
            where.append("(p.visibility = 'public' OR p.user_id = ?)")
            args.append(uid)
            where.append("(p.status = 'published' OR p.user_id = ?)")
            args.append(uid)

        if view == "mine" and user:
            where.append("p.user_id = ?")
            args.append(uid)
        elif view == "bookmarks" and user:
            where.append("EXISTS (SELECT 1 FROM bookmarks b WHERE b.post_id = p.id AND b.user_id = ?)")
            args.append(uid)
        elif view in {"dashboard", "explore"}:
            where.append("p.status = 'published'")

        if post_type:
            where.append("p.type = ?")
            args.append(post_type)

        if search_q:
            like_q = f"%{search_q}%"
            where.append(
                "(LOWER(COALESCE(p.title,'')) LIKE ? OR LOWER(COALESCE(p.description,'')) LIKE ? "
                "OR LOWER(COALESCE(p.content,'')) LIKE ? OR LOWER(COALESCE(p.category,'')) LIKE ? "
                "OR LOWER(COALESCE(p.tags,'')) LIKE ? OR LOWER(COALESCE(p.youtube_title,'')) LIKE ? "
                "OR LOWER(COALESCE(u.display_name,'')) LIKE ?)"
            )
            args.extend([like_q, like_q, like_q, like_q, like_q, like_q, like_q])

        where_sql = f"WHERE {' AND '.join(where)}" if where else ""
        order_sql = "p.likes_count DESC, p.id DESC" if view == "explore" else "p.id DESC"

        sql = f"""
            SELECT p.*,
                   u.username AS author_username,
                   u.display_name AS author_display_name,
                   u.avatar_color AS author_avatar_color,
                   EXISTS(SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked_by_me,
                   EXISTS(SELECT 1 FROM bookmarks b WHERE b.post_id = p.id AND b.user_id = ?) AS bookmarked_by_me
            FROM posts p
            LEFT JOIN users u ON u.id = p.user_id
            {where_sql}
            ORDER BY {order_sql}
            LIMIT 100
        """
        full_args = [uid, uid, *args]
        with get_db_connection() as conn:
            rows = conn.execute(sql, full_args).fetchall()
            posts = [
                {
                    **dict(row),
                    "liked_by_me": bool(row["liked_by_me"]),
                    "bookmarked_by_me": bool(row["bookmarked_by_me"]),
                    "is_hidden": bool(row["is_hidden"]),
                }
                for row in rows
            ]
        self.send_json(HTTPStatus.OK, {"posts": posts})

    def handle_create_post(self) -> None:
        user = self.require_admin()
        if not user:
            return
        body = self.read_json_body()
        if body is None:
            return

        post_type = str(body.get("type") or "").strip().lower()
        if post_type not in VALID_POST_TYPES:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Invalid post type")
            return

        title = str(body.get("title") or "").strip()[:160]
        description = str(body.get("description") or "").strip()[:300]
        alt_text = str(body.get("alt_text") or "").strip()[:200]
        category = str(body.get("category") or "General").strip()[:40] or "General"
        tags = str(body.get("tags") or "").strip()[:160]
        content = str(body.get("content") or "").strip()[:10000]
        media_url = str(body.get("media_url") or "").strip()
        visibility = str(body.get("visibility") or "public").strip().lower()
        if visibility not in VALID_VISIBILITIES:
            visibility = "public"
        status = str(body.get("status") or "published").strip().lower()
        if status not in VALID_STATUSES:
            status = "published"

        youtube_id = str(body.get("youtube_id") or "").strip()
        youtube_title = str(body.get("youtube_title") or "").strip()[:200]
        youtube_author = str(body.get("youtube_author") or "").strip()[:100]
        youtube_thumb = str(body.get("youtube_thumb") or "").strip()

        if post_type == "message" and not content:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Message content is required")
            return
        if post_type == "blog" and (not title or not content):
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Blog title and content are required")
            return
        if post_type in {"photo", "video", "audio"} and not media_url.startswith("/uploads/"):
            self.send_error_json(HTTPStatus.BAD_REQUEST, "A valid uploaded media file is required")
            return
        if post_type == "youtube":
            raw_yt = youtube_id or str(body.get("youtube_url") or "")
            if len(raw_yt) != 11:
                extracted = extract_youtube_id(raw_yt)
                youtube_id = extracted or ""
            if not youtube_id:
                self.send_error_json(HTTPStatus.BAD_REQUEST, "Valid YouTube URL or video ID is required")
                return
            if not youtube_title or not youtube_thumb:
                info = fetch_youtube_info(youtube_id)
                youtube_title = youtube_title or info["title"]
                youtube_author = youtube_author or info["author"]
                youtube_thumb = youtube_thumb or info["thumbnail"]

        created_at = utc_now()
        with get_db_connection() as conn:
            cursor = conn.execute(
                """
                INSERT INTO posts (
                    type, title, description, alt_text, category, tags, status,
                    content, media_url,
                    youtube_id, youtube_title, youtube_author, youtube_thumb,
                    created_at, user_id, visibility
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    post_type,
                    title,
                    description,
                    alt_text,
                    category,
                    tags,
                    status,
                    content,
                    media_url,
                    youtube_id,
                    youtube_title,
                    youtube_author,
                    youtube_thumb,
                    created_at,
                    user["id"],
                    visibility,
                ),
            )
            post_id = cursor.lastrowid
            conn.commit()
            row = conn.execute(
                """
                SELECT p.*, u.username AS author_username, u.display_name AS author_display_name,
                       u.avatar_color AS author_avatar_color
                FROM posts p LEFT JOIN users u ON u.id = p.user_id WHERE p.id = ?
                """,
                (post_id,),
            ).fetchone()
            post_data = {**dict(row), "liked_by_me": False, "bookmarked_by_me": False, "is_hidden": False}
        self.send_json(HTTPStatus.CREATED, {"post": post_data})

    def handle_get_single_post(self, post_id: int) -> None:
        user = self.get_current_user()
        uid = user["id"] if user else -1
        is_admin = bool(user and user["role"] == "admin")
        with get_db_connection() as conn:
            row = conn.execute(
                """
                SELECT p.*, u.username AS author_username, u.display_name AS author_display_name,
                       u.avatar_color AS author_avatar_color,
                       EXISTS(SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked_by_me,
                       EXISTS(SELECT 1 FROM bookmarks b WHERE b.post_id = p.id AND b.user_id = ?) AS bookmarked_by_me
                FROM posts p LEFT JOIN users u ON u.id = p.user_id WHERE p.id = ?
                """,
                (uid, uid, post_id),
            ).fetchone()
            if not row:
                self.send_error_json(HTTPStatus.NOT_FOUND, "Post not found")
                return
            if not is_admin and row["user_id"] != uid:
                if row["is_hidden"] or row["visibility"] != "public" or row["status"] != "published":
                    self.send_error_json(HTTPStatus.NOT_FOUND, "Post not found")
                    return
            related_rows = conn.execute(
                """
                SELECT p.id, p.type, p.title, p.youtube_title, p.category, p.created_at
                FROM posts p
                WHERE p.id != ? AND p.visibility = 'public' AND p.status = 'published' AND p.is_hidden = 0
                  AND (p.category = ? OR p.type = ?)
                ORDER BY p.likes_count DESC, p.id DESC LIMIT 3
                """,
                (post_id, row["category"] or "General", row["type"]),
            ).fetchall()
        post_data = {
            **dict(row),
            "liked_by_me": bool(row["liked_by_me"]),
            "bookmarked_by_me": bool(row["bookmarked_by_me"]),
            "is_hidden": bool(row["is_hidden"]),
        }
        self.send_json(HTTPStatus.OK, {"post": post_data, "related": [dict(r) for r in related_rows]})

    def handle_update_post(self, post_id: int) -> None:
        user = self.require_admin()
        if not user:
            return
        body = self.read_json_body()
        if body is None:
            return
        visibility = body.get("visibility")
        status = body.get("status")
        if visibility is not None and str(visibility).strip().lower() not in VALID_VISIBILITIES:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Invalid visibility")
            return
        if status is not None and str(status).strip().lower() not in VALID_STATUSES:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Invalid status")
            return

        with get_db_connection() as conn:
            post = conn.execute("SELECT * FROM posts WHERE id = ?", (post_id,)).fetchone()
            if not post:
                self.send_error_json(HTTPStatus.NOT_FOUND, "Post not found")
                return
            new_vis = str(visibility).strip().lower() if visibility is not None else post["visibility"]
            new_status = str(status).strip().lower() if status is not None else post["status"]
            new_title = str(body["title"]).strip()[:160] if "title" in body else post["title"]
            new_desc = str(body["description"]).strip()[:300] if "description" in body else post["description"]
            new_alt = str(body["alt_text"]).strip()[:200] if "alt_text" in body else post["alt_text"]
            new_cat = (str(body["category"]).strip()[:40] or "General") if "category" in body else post["category"]
            new_tags = str(body["tags"]).strip()[:160] if "tags" in body else post["tags"]
            new_content = str(body["content"]).strip()[:10000] if "content" in body else post["content"]
            conn.execute(
                """
                UPDATE posts
                SET visibility = ?, status = ?, title = ?, description = ?,
                    alt_text = ?, category = ?, tags = ?, content = ?
                WHERE id = ?
                """,
                (new_vis, new_status, new_title, new_desc, new_alt, new_cat, new_tags, new_content, post_id),
            )
            conn.commit()
        self.send_json(HTTPStatus.OK, {"ok": True, "visibility": new_vis, "status": new_status})

    def handle_delete_post(self, post_id: int) -> None:
        user = self.require_admin()
        if not user:
            return
        with get_db_connection() as conn:
            post = conn.execute("SELECT * FROM posts WHERE id = ?", (post_id,)).fetchone()
            if not post:
                self.send_error_json(HTTPStatus.NOT_FOUND, "Post not found")
                return
            conn.execute("DELETE FROM posts WHERE id = ?", (post_id,))
            conn.commit()
        self.send_json(HTTPStatus.OK, {"ok": True})

    def handle_toggle_like(self, post_id: int) -> None:
        user = self.require_user()
        if not user:
            return
        with get_db_connection() as conn:
            post = conn.execute("SELECT id, user_id, title, type FROM posts WHERE id = ?", (post_id,)).fetchone()
            if not post:
                self.send_error_json(HTTPStatus.NOT_FOUND, "Post not found")
                return
            existing = conn.execute(
                "SELECT 1 FROM likes WHERE user_id = ? AND post_id = ?",
                (user["id"], post_id),
            ).fetchone()
            if existing:
                conn.execute("DELETE FROM likes WHERE user_id = ? AND post_id = ?", (user["id"], post_id))
                liked = False
            else:
                conn.execute(
                    "INSERT INTO likes (user_id, post_id, created_at) VALUES (?, ?, ?)",
                    (user["id"], post_id, utc_now()),
                )
                liked = True
                if post["user_id"] and post["user_id"] != user["id"]:
                    conn.execute(
                        """
                        INSERT INTO notifications (user_id, actor_id, type, post_id, message, created_at)
                        VALUES (?, ?, 'like', ?, ?, ?)
                        """,
                        (
                            post["user_id"],
                            user["id"],
                            post_id,
                            f"{user['display_name']} liked your {post['type']} post.",
                            utc_now(),
                        ),
                    )
            count = conn.execute("SELECT COUNT(*) FROM likes WHERE post_id = ?", (post_id,)).fetchone()[0]
            conn.execute("UPDATE posts SET likes_count = ? WHERE id = ?", (count, post_id))
            conn.commit()
        self.send_json(HTTPStatus.OK, {"liked": liked, "likes_count": count})

    def handle_toggle_bookmark(self, post_id: int) -> None:
        user = self.require_user()
        if not user:
            return
        with get_db_connection() as conn:
            post = conn.execute("SELECT id FROM posts WHERE id = ?", (post_id,)).fetchone()
            if not post:
                self.send_error_json(HTTPStatus.NOT_FOUND, "Post not found")
                return
            existing = conn.execute(
                "SELECT 1 FROM bookmarks WHERE user_id = ? AND post_id = ?",
                (user["id"], post_id),
            ).fetchone()
            if existing:
                conn.execute("DELETE FROM bookmarks WHERE user_id = ? AND post_id = ?", (user["id"], post_id))
                bookmarked = False
            else:
                conn.execute(
                    "INSERT INTO bookmarks (user_id, post_id, created_at) VALUES (?, ?, ?)",
                    (user["id"], post_id, utc_now()),
                )
                bookmarked = True
            conn.commit()
        self.send_json(HTTPStatus.OK, {"bookmarked": bookmarked})

    def handle_get_comments(self, post_id: int) -> None:
        with get_db_connection() as conn:
            rows = conn.execute(
                """
                SELECT c.id, c.post_id, c.content, c.created_at,
                       u.username, u.display_name, u.avatar_color
                FROM comments c
                JOIN users u ON u.id = c.user_id
                WHERE c.post_id = ?
                ORDER BY c.id ASC
                """,
                (post_id,),
            ).fetchall()
            comments = [dict(r) for r in rows]
        self.send_json(HTTPStatus.OK, {"comments": comments})

    def handle_create_comment(self, post_id: int) -> None:
        user = self.require_user()
        if not user:
            return
        body = self.read_json_body()
        if body is None:
            return
        content = str(body.get("content") or "").strip()[:1000]
        if not content:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Comment cannot be empty")
            return

        with get_db_connection() as conn:
            post = conn.execute("SELECT id, user_id, type FROM posts WHERE id = ?", (post_id,)).fetchone()
            if not post:
                self.send_error_json(HTTPStatus.NOT_FOUND, "Post not found")
                return
            now = utc_now()
            cur = conn.execute(
                "INSERT INTO comments (post_id, user_id, content, created_at) VALUES (?, ?, ?, ?)",
                (post_id, user["id"], content, now),
            )
            comment_id = cur.lastrowid
            count = conn.execute("SELECT COUNT(*) FROM comments WHERE post_id = ?", (post_id,)).fetchone()[0]
            conn.execute("UPDATE posts SET comments_count = ? WHERE id = ?", (count, post_id))
            if post["user_id"] and post["user_id"] != user["id"]:
                conn.execute(
                    """
                    INSERT INTO notifications (user_id, actor_id, type, post_id, message, created_at)
                    VALUES (?, ?, 'comment', ?, ?, ?)
                    """,
                    (
                        post["user_id"],
                        user["id"],
                        post_id,
                        f"{user['display_name']} commented on your {post['type']} post.",
                        now,
                    ),
                )
            conn.commit()
            row = conn.execute(
                """
                SELECT c.id, c.post_id, c.content, c.created_at,
                       u.username, u.display_name, u.avatar_color
                FROM comments c JOIN users u ON u.id = c.user_id WHERE c.id = ?
                """,
                (comment_id,),
            ).fetchone()
        self.send_json(HTTPStatus.CREATED, {"comment": dict(row), "comments_count": count})

    # --- Handlers: Notifications, Reports & Admin ---

    def handle_get_notifications(self) -> None:
        user = self.require_user()
        if not user:
            return
        with get_db_connection() as conn:
            rows = conn.execute(
                "SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 50",
                (user["id"],),
            ).fetchall()
            unread = conn.execute(
                "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0",
                (user["id"],),
            ).fetchone()[0]
        self.send_json(
            HTTPStatus.OK,
            {"notifications": [{**dict(r), "is_read": bool(r["is_read"])} for r in rows], "unread_count": unread},
        )

    def handle_mark_notifications_read(self) -> None:
        user = self.require_user()
        if not user:
            return
        with get_db_connection() as conn:
            conn.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (user["id"],))
            conn.commit()
        self.send_json(HTTPStatus.OK, {"ok": True})

    def handle_report_post(self, post_id: int) -> None:
        user = self.require_user()
        if not user:
            return
        body = self.read_json_body()
        if body is None:
            return
        reason = str(body.get("reason") or "").strip()[:300]
        if not reason:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Please provide a reason for reporting.")
            return
        with get_db_connection() as conn:
            post = conn.execute("SELECT id FROM posts WHERE id = ?", (post_id,)).fetchone()
            if not post:
                self.send_error_json(HTTPStatus.NOT_FOUND, "Post not found")
                return
            conn.execute(
                "INSERT INTO reports (post_id, reporter_id, reason, created_at) VALUES (?, ?, ?, ?)",
                (post_id, user["id"], reason, utc_now()),
            )
            conn.commit()
        self.send_json(HTTPStatus.CREATED, {"ok": True})

    def handle_admin_overview(self) -> None:
        admin = self.require_admin()
        if not admin:
            return
        upload_bytes = sum(f.stat().st_size for f in UPLOADS_DIR.glob("*") if f.is_file())
        with get_db_connection() as conn:
            stats = {
                "users_count": conn.execute("SELECT COUNT(*) FROM users").fetchone()[0],
                "posts_count": conn.execute("SELECT COUNT(*) FROM posts").fetchone()[0],
                "drafts_count": conn.execute("SELECT COUNT(*) FROM posts WHERE status = 'draft'").fetchone()[0],
                "hidden_posts_count": conn.execute("SELECT COUNT(*) FROM posts WHERE is_hidden = 1").fetchone()[0],
                "open_reports_count": conn.execute("SELECT COUNT(*) FROM reports WHERE status = 'open'").fetchone()[0],
                "comments_count": conn.execute("SELECT COUNT(*) FROM comments").fetchone()[0],
                "contacts_count": conn.execute("SELECT COUNT(*) FROM contact_messages").fetchone()[0],
                "announcements_count": conn.execute("SELECT COUNT(*) FROM announcements WHERE is_active = 1").fetchone()[0],
                "storage_mb": round(upload_bytes / (1024 * 1024), 2),
            }
        self.send_json(HTTPStatus.OK, {"stats": stats})

    def handle_get_announcements(self, admin_all: bool = False) -> None:
        if admin_all:
            admin = self.require_admin()
            if not admin:
                return
            sql = "SELECT * FROM announcements ORDER BY id DESC LIMIT 50"
        else:
            sql = "SELECT * FROM announcements WHERE is_active = 1 ORDER BY id DESC LIMIT 20"
        with get_db_connection() as conn:
            rows = conn.execute(sql).fetchall()
        self.send_json(
            HTTPStatus.OK,
            {"announcements": [{**dict(r), "is_active": bool(r["is_active"])} for r in rows]},
        )

    def handle_admin_create_announcement(self) -> None:
        admin = self.require_admin()
        if not admin:
            return
        body = self.read_json_body()
        if body is None:
            return
        title = str(body.get("title") or "").strip()[:140]
        text = str(body.get("body") or "").strip()[:1000]
        badge = str(body.get("badge") or "Update").strip()[:24] or "Update"
        if not title or not text:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Announcement title and body are required.")
            return
        with get_db_connection() as conn:
            cur = conn.execute(
                "INSERT INTO announcements (title, body, badge, is_active, created_at) VALUES (?, ?, ?, 1, ?)",
                (title, text, badge, utc_now()),
            )
            ann_id = cur.lastrowid
            conn.commit()
            row = conn.execute("SELECT * FROM announcements WHERE id = ?", (ann_id,)).fetchone()
        self.send_json(HTTPStatus.CREATED, {"announcement": {**dict(row), "is_active": True}})

    def handle_admin_toggle_announcement(self, ann_id: int) -> None:
        admin = self.require_admin()
        if not admin:
            return
        with get_db_connection() as conn:
            row = conn.execute("SELECT id, is_active FROM announcements WHERE id = ?", (ann_id,)).fetchone()
            if not row:
                self.send_error_json(HTTPStatus.NOT_FOUND, "Announcement not found")
                return
            new_state = 0 if row["is_active"] else 1
            conn.execute("UPDATE announcements SET is_active = ? WHERE id = ?", (new_state, ann_id))
            conn.commit()
        self.send_json(HTTPStatus.OK, {"is_active": bool(new_state)})

    def handle_admin_delete_announcement(self, ann_id: int) -> None:
        admin = self.require_admin()
        if not admin:
            return
        with get_db_connection() as conn:
            conn.execute("DELETE FROM announcements WHERE id = ?", (ann_id,))
            conn.commit()
        self.send_json(HTTPStatus.OK, {"ok": True})

    def handle_admin_contacts(self) -> None:
        admin = self.require_admin()
        if not admin:
            return
        with get_db_connection() as conn:
            rows = conn.execute("SELECT * FROM contact_messages ORDER BY id DESC LIMIT 100").fetchall()
        self.send_json(HTTPStatus.OK, {"contacts": [dict(r) for r in rows]})

    def handle_admin_delete_contact(self, contact_id: int) -> None:
        admin = self.require_admin()
        if not admin:
            return
        with get_db_connection() as conn:
            conn.execute("DELETE FROM contact_messages WHERE id = ?", (contact_id,))
            conn.commit()
        self.send_json(HTTPStatus.OK, {"ok": True})

    def handle_admin_backup(self) -> None:
        admin = self.require_admin()
        if not admin:
            return
        with tempfile.NamedTemporaryFile(suffix=".db", delete=False) as tmp:
            tmp_path = Path(tmp.name)
        try:
            with get_db_connection() as src:
                dst = sqlite3.connect(tmp_path)
                src.backup(dst)
                dst.close()
            data = tmp_path.read_bytes()
        finally:
            tmp_path.unlink(missing_ok=True)

        self.send_response(HTTPStatus.OK)
        self.send_security_headers()
        self.send_header("Content-Type", "application/octet-stream")
        self.send_header("Content-Disposition", 'attachment; filename="media_hub_backup.db"')
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def handle_admin_reports(self) -> None:
        admin = self.require_admin()
        if not admin:
            return
        with get_db_connection() as conn:
            rows = conn.execute(
                """
                SELECT r.*, p.type AS post_type, p.title AS post_title, p.content AS post_content,
                       p.is_hidden AS post_is_hidden, u.username AS reporter_username
                FROM reports r
                JOIN posts p ON p.id = r.post_id
                JOIN users u ON u.id = r.reporter_id
                ORDER BY CASE WHEN r.status = 'open' THEN 0 ELSE 1 END, r.id DESC
                LIMIT 100
                """
            ).fetchall()
        self.send_json(HTTPStatus.OK, {"reports": [dict(r) for r in rows]})

    def handle_admin_resolve_report(self, report_id: int) -> None:
        admin = self.require_admin()
        if not admin:
            return
        body = self.read_json_body()
        if body is None:
            return
        action = str(body.get("action") or "dismiss").strip().lower()
        if action not in {"hide_post", "delete_post", "dismiss"}:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Invalid moderation action")
            return

        with get_db_connection() as conn:
            report = conn.execute("SELECT * FROM reports WHERE id = ?", (report_id,)).fetchone()
            if not report:
                self.send_error_json(HTTPStatus.NOT_FOUND, "Report not found")
                return
            now = utc_now()
            if action == "hide_post":
                conn.execute("UPDATE posts SET is_hidden = 1 WHERE id = ?", (report["post_id"],))
                conn.execute(
                    "UPDATE reports SET status = 'resolved', resolved_at = ? WHERE id = ?",
                    (now, report_id),
                )
            elif action == "delete_post":
                conn.execute("DELETE FROM posts WHERE id = ?", (report["post_id"],))
            else:
                conn.execute(
                    "UPDATE reports SET status = 'dismissed', resolved_at = ? WHERE id = ?",
                    (now, report_id),
                )
            conn.commit()
        self.send_json(HTTPStatus.OK, {"ok": True})

    def handle_admin_users(self) -> None:
        admin = self.require_admin()
        if not admin:
            return
        with get_db_connection() as conn:
            rows = conn.execute("SELECT * FROM users ORDER BY id ASC").fetchall()
        self.send_json(HTTPStatus.OK, {"users": [serialize_user(r, include_email=True) for r in rows]})

    def handle_admin_toggle_ban(self, target_user_id: int) -> None:
        admin = self.require_admin()
        if not admin:
            return
        if target_user_id == admin["id"]:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Cannot suspend your own admin account.")
            return
        with get_db_connection() as conn:
            target = conn.execute("SELECT id, is_banned FROM users WHERE id = ?", (target_user_id,)).fetchone()
            if not target:
                self.send_error_json(HTTPStatus.NOT_FOUND, "User not found")
                return
            new_state = 0 if target["is_banned"] else 1
            conn.execute("UPDATE users SET is_banned = ? WHERE id = ?", (new_state, target_user_id))
            if new_state == 1:
                conn.execute("DELETE FROM sessions WHERE user_id = ?", (target_user_id,))
            conn.commit()
        self.send_json(HTTPStatus.OK, {"is_banned": bool(new_state)})

    def handle_admin_toggle_hide(self, post_id: int) -> None:
        admin = self.require_admin()
        if not admin:
            return
        with get_db_connection() as conn:
            post = conn.execute("SELECT id, is_hidden FROM posts WHERE id = ?", (post_id,)).fetchone()
            if not post:
                self.send_error_json(HTTPStatus.NOT_FOUND, "Post not found")
                return
            new_state = 0 if post["is_hidden"] else 1
            conn.execute("UPDATE posts SET is_hidden = ? WHERE id = ?", (new_state, post_id))
            conn.commit()
        self.send_json(HTTPStatus.OK, {"is_hidden": bool(new_state)})

    # --- Handlers: Upload, YouTube & SEO ---

    def handle_upload(self) -> None:
        user = self.require_admin()
        if not user:
            return
        try:
            content_length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Invalid Content-Length")
            return

        if content_length <= 0:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Empty upload payload")
            return
        if content_length > MAX_UPLOAD_BYTES:
            max_mb = MAX_UPLOAD_BYTES // (1024 * 1024)
            self.send_error_json(HTTPStatus.REQUEST_ENTITY_TOO_LARGE, f"File exceeds {max_mb} MB limit")
            return

        raw_filename = self.headers.get("X-Filename", "upload.bin")
        data = self.rfile.read(content_length)
        ok, info = validate_upload(raw_filename, data)
        if not ok:
            self.send_error_json(HTTPStatus.BAD_REQUEST, info)
            return

        filename = sanitize_filename(raw_filename)
        dest_path = UPLOADS_DIR / filename
        try:
            dest_path.write_bytes(data)
        except OSError:
            self.send_error_json(HTTPStatus.INTERNAL_SERVER_ERROR, "Failed to store uploaded file")
            return

        self.send_json(
            HTTPStatus.CREATED,
            {"url": f"/uploads/{filename}", "filename": filename, "mime": info},
        )

    def handle_youtube_info(self, query_string: str) -> None:
        params = urllib.parse.parse_qs(query_string)
        raw_url = params.get("url", [""])[0]
        if not raw_url:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Missing url query parameter")
            return
        video_id = extract_youtube_id(raw_url)
        if not video_id:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Could not extract YouTube video ID")
            return
        self.send_json(HTTPStatus.OK, fetch_youtube_info(video_id))

    def handle_contact_submit(self) -> None:
        body = self.read_json_body()
        if body is None:
            return
        # Honeypot spam trap: bots that fill hidden 'website' field are rejected
        if str(body.get("website") or "").strip():
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Spam submission rejected.")
            return
        name = str(body.get("name") or "").strip()[:80]
        email = str(body.get("email") or "").strip().lower()[:120]
        subject = str(body.get("subject") or "").strip()[:160]
        message = str(body.get("message") or "").strip()[:3000]
        if not name or not EMAIL_RE.match(email) or not subject or not message:
            self.send_error_json(HTTPStatus.BAD_REQUEST, "Name, valid email, subject, and message are required.")
            return
        with get_db_connection() as conn:
            conn.execute(
                "INSERT INTO contact_messages (name, email, subject, message, created_at) VALUES (?, ?, ?, ?, ?)",
                (name, email, subject, message, utc_now()),
            )
            conn.commit()

        # Optional SMTP delivery to owner's private email (configured via env)
        smtp_host = os.environ.get("SMTP_HOST", "").strip()
        smtp_port = int(os.environ.get("SMTP_PORT", "587").strip() or "587")
        smtp_user = os.environ.get("SMTP_USER", "").strip()
        smtp_pass = os.environ.get("SMTP_PASSWORD", "").strip()
        to_email = os.environ.get("CONTACT_TO_EMAIL", "").strip()
        if all([smtp_host, smtp_user, smtp_pass, to_email]):
            try:
                msg = EmailMessage()
                msg["Subject"] = f"[MediaHub Contact] {subject}"
                msg["From"] = smtp_user
                msg["To"] = to_email
                msg["Reply-To"] = email
                msg.set_content(f"From: {name} <{email}>\n\n{message}")
                with smtplib.SMTP(smtp_host, smtp_port, timeout=10) as srv:
                    srv.starttls()
                    srv.login(smtp_user, smtp_pass)
                    srv.send_message(msg)
            except Exception as exc:  # noqa: BLE001
                print(f"[CONTACT SMTP WARNING] {exc}")

        self.send_json(HTTPStatus.CREATED, {"ok": True, "message": "Thank you — your message has been received."})

    def handle_sitemap(self) -> None:
        host_hdr = html.escape(self.headers.get("Host") or f"127.0.0.1:{PORT}")
        scheme = "https" if self.headers.get("X-Forwarded-Proto") == "https" else "http"
        base = f"{scheme}://{host_hdr}"
        static_paths = ["/", "/updates", "/articles", "/blog", "/photos", "/videos", "/audio", "/explore", "/about", "/contact", "/search", "/privacy", "/terms"]
        urls = [f"<url><loc>{base}{p}</loc></url>" for p in static_paths]
        with get_db_connection() as conn:
            rows = conn.execute(
                "SELECT id FROM posts WHERE visibility = 'public' AND status = 'published' AND is_hidden = 0 ORDER BY id DESC LIMIT 200"
            ).fetchall()
            for r in rows:
                urls.append(f"<url><loc>{base}/post/{r['id']}</loc></url>")
        xml = (
            '<?xml version="1.0" encoding="UTF-8"?>'
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
            f"{''.join(urls)}</urlset>"
        )
        self.send_text(HTTPStatus.OK, "application/xml; charset=utf-8", xml)


def main() -> None:
    """Initialize storage and start the MediaHub Pro HTTP server."""
    load_env_file(BASE_DIR / ".env")
    init_db()
    server = ThreadingHTTPServer((HOST, PORT), MediaHubHandler)
    print(f"MediaHub Pro listening on http://{HOST}:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
