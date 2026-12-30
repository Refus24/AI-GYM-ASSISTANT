"""The web application: addresses, limits, security headers and the app's web build.

Started with ``python -m server.api``. What each address does is in routes.py.
"""

import logging
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse
from starlette.exceptions import HTTPException

from server.api import clerk, db, pages, routes, settings
from server.api.security import limiter
from server.api.validation import ValidationError, parse_json
from server.coach.config import WEB_DIR

log = logging.getLogger("gym")


def content_policy(clerk_address: str) -> str:
    """What a page may load. Everything not listed is blocked by the browser.

    With Clerk on, its login script, its bot checks and its profile pictures are added.
    """
    bot_check = (
        "https://challenges.cloudflare.com https://*.protect.clerk.com:*" if clerk_address else ""
    )
    pictures = "https://img.clerk.com" if clerk_address else ""
    rules = {
        "default-src": "'self'",
        "script-src": f"'self' {clerk_address} {bot_check}",
        "connect-src": f"'self' {clerk_address} {bot_check}",
        "frame-src": f"'self' {bot_check}",
        "worker-src": "'self' blob:",
        "style-src": "'self' 'unsafe-inline'",
        "img-src": f"'self' data: blob: {pictures}",
        "font-src": "'self' data:",
        "frame-ancestors": "'none'",
        "base-uri": "'self'",
        "form-action": "'self'",
        "object-src": "'none'",
    }
    return "; ".join(f"{name} {' '.join(allowed.split())}" for name, allowed in rules.items())


SECURITY_HEADERS = {
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    # Clerk needs to know which website asks; other sites never see the full address
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": content_policy(clerk.ISSUER),
}


@asynccontextmanager
async def lifespan(_app):
    db.init_db()
    yield


# the interactive API pages are left out: they need outside scripts and help an attacker
app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)


@app.middleware("http")
async def guard(request: Request, call_next):
    if not limiter.allow(("all", visitor(request)), 600, 60):
        response = JSONResponse({"error": "Too many requests. Wait a minute."}, 429)
    else:
        try:
            response = await call_next(request)
        except Exception:  # details go to the server log only
            log.exception("request failed: %s %s", request.method, request.url.path)
            response = JSONResponse({"error": "Something went wrong on the server."}, 500)
    response.headers.update(SECURITY_HEADERS)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    if settings.PRODUCTION:
        response.headers["Strict-Transport-Security"] = "max-age=31536000"
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_origin_regex=None if settings.PRODUCTION else settings.DEV_ORIGIN_REGEX,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Content-Type", "Authorization"],
    allow_private_network=not settings.PRODUCTION,
    max_age=600,
)


@app.exception_handler(ValidationError)
async def invalid(_request, error):
    return JSONResponse({"error": "Invalid input: " + str(error)}, 400)


@app.exception_handler(routes.HttpError)
async def refused(_request, error):
    return JSONResponse({"error": str(error)}, error.status)


@app.exception_handler(HTTPException)
async def http_error(_request, error):
    if error.status_code in (404, 405):  # also for a wrong method: say nothing about what exists
        return JSONResponse({"error": "not found"}, 404)
    return JSONResponse({"error": str(error.detail)}, error.status_code)


async def body(request: Request) -> dict:
    """The JSON object in the request, refused while it is still arriving if it is too big."""
    data = bytearray()
    async for chunk in request.stream():
        data += chunk
        if len(data) > settings.MAX_BODY_BYTES:
            raise routes.HttpError(413, "Request too large.")
    return parse_json(bytes(data))


def token(request: Request):
    header = request.headers.get("Authorization", "")
    return header[7:] if header.startswith("Bearer ") else None


def visitor(request: Request):
    return request.client.host if request.client else "?"


# ---------- API ----------


@app.get("/api/health")
def health():
    return routes.health()


@app.get("/api/foods")
def foods(q: str = "", limit: str = "40"):
    return routes.search_foods(q, limit)


@app.get("/api/exercises")
def exercises():
    return routes.list_exercises()


@app.get("/api/state")
def get_state(auth=Depends(token)):
    return routes.get_state(auth)


@app.put("/api/state")
def put_state(auth=Depends(token), data=Depends(body)):
    return routes.put_state(auth, data)


@app.post("/api/consent")
def give_consent(auth=Depends(token), data=Depends(body)):
    return routes.give_consent(auth, data)


@app.delete("/api/consent")
def withdraw_consent(auth=Depends(token)):
    return routes.withdraw_consent(auth)


@app.get("/api/export")
def export(auth=Depends(token)):
    return routes.export(auth)


@app.post("/api/register")
def register(data=Depends(body), ip=Depends(visitor)):
    return routes.register(data, ip)


@app.post("/api/login")
def login(data=Depends(body), ip=Depends(visitor)):
    return routes.login(data, ip)


@app.post("/api/logout")
def logout(auth=Depends(token)):
    return routes.logout(auth)


@app.delete("/api/account")
def delete_account(auth=Depends(token), data=Depends(body), ip=Depends(visitor)):
    return routes.delete_account(auth, data, ip)


@app.post("/api/recommend")
def recommend(auth=Depends(token), data=Depends(body), ip=Depends(visitor)):
    return routes.recommend(data, auth, ip)


@app.get("/api/owner/summary")
def owner_summary(auth=Depends(token)):
    return routes.owner_summary(auth)


# ---------- pages around the app ----------


@app.get("/download")
def download_page():
    return HTMLResponse(pages.download())


@app.get("/privacy")
def privacy_page():
    return HTMLResponse(pages.privacy())


@app.get("/terms")
def terms_page():
    return HTMLResponse(pages.terms())


# ---------- the app's web build (one server serves both) ----------


@app.get("/{path:path}")
def web(path: str):
    if path.startswith("api/"):
        raise HTTPException(404)
    root = WEB_DIR.resolve()
    if not (root / "index.html").exists():
        if path:
            raise HTTPException(404)
        return routes.health()
    file = (root / path).resolve()
    if root not in file.parents or not file.is_file():
        file = root / "index.html"  # single-page app: unknown paths get the app
    return FileResponse(file)
