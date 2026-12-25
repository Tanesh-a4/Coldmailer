import time
import os
import jwt
import secrets
from functools import lru_cache
from urllib.parse import urlparse
from typing import Optional, Dict, Any
from fastapi import HTTPException, Security, Depends
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from server.database import get_setting, set_setting

JWT_SECRET = os.getenv("JWT_SECRET") or secrets.token_urlsafe(48)
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_SECONDS = 7 * 24 * 3600  # 7 Days valid

security_scheme = HTTPBearer(auto_error=False)

def get_admin_credentials() -> Dict[str, str]:
    username = get_setting("ADMIN_USERNAME", "admin")
    password = get_setting("ADMIN_PASSWORD", "admin123")
    return {"username": username, "password": password}

def create_access_token(username: str) -> str:
    payload = {
        "sub": username,
        "iat": int(time.time()),
        "exp": int(time.time()) + JWT_EXPIRATION_SECONDS
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        decoded = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        return decoded
    except jwt.InvalidTokenError:
        return None

def clerk_mode() -> bool:
    # Existing Clerk deployments must fail closed until their full configuration is set.
    return bool(os.getenv("CLERK_SECRET_KEY") or os.getenv("CLERK_ISSUER"))


def clerk_configured() -> bool:
    issuer = os.getenv("CLERK_ISSUER", "").rstrip("/")
    parsed = urlparse(issuer)
    return bool(parsed.scheme == "https" and parsed.hostname and not parsed.path and not parsed.query
                and not parsed.fragment and not parsed.username and not parsed.password
                and os.getenv("CLERK_OWNER_USER_ID", "").startswith("user_")
                and authorized_parties())


def authorized_parties():
    return {part.strip().rstrip("/") for part in os.getenv("CLERK_AUTHORIZED_PARTIES", "https://coldmailer-topaz.vercel.app").split(",") if part.strip()}


def clerk_data_user_id() -> str:
    # Keep the existing personal workspace; only the explicitly allowlisted Clerk account may access it.
    return os.getenv("CLERK_DATA_USER_ID", "admin")


@lru_cache(maxsize=4)
def clerk_jwks(issuer: str):
    return jwt.PyJWKClient(issuer + "/.well-known/jwks.json", cache_jwk_set=True, lifespan=300, timeout=5)


def verify_clerk_token(token: str) -> Dict[str, Any]:
    if not clerk_configured():
        raise HTTPException(status_code=503, detail="Clerk is not configured on the backend. Set CLERK_ISSUER and CLERK_OWNER_USER_ID on Render.")
    issuer = os.environ["CLERK_ISSUER"].rstrip("/")
    try:
        header = jwt.get_unverified_header(token)
        if header.get("alg") != "RS256" or not header.get("kid"):
            raise jwt.InvalidTokenError("Invalid Clerk token header")
        key = clerk_jwks(issuer).get_signing_key_from_jwt(token).key
        decoded = jwt.decode(token, key, algorithms=["RS256"], issuer=issuer, leeway=5,
                             options={"require": ["exp", "iat", "nbf", "iss", "sub", "sid", "azp"], "verify_aud": False})
        if decoded.get("azp") not in authorized_parties() or decoded.get("sts") == "pending":
            raise jwt.InvalidTokenError("Unauthorized session origin or status")
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(status_code=503, detail="Unable to reach Clerk signing keys. Try again shortly.")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid or expired Clerk session. Sign in again.")
    if decoded.get("sub") != os.environ["CLERK_OWNER_USER_ID"]:
        raise HTTPException(status_code=403, detail="This Clerk account is not authorized for the ColdMail workspace.")
    decoded["user_id"] = clerk_data_user_id()
    return decoded


def verify_authenticated_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme)) -> Dict[str, Any]:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Please sign in.")
    if clerk_mode():
        return verify_clerk_token(credentials.credentials)
    decoded = decode_access_token(credentials.credentials)
    if not decoded or decoded.get("sub") != get_admin_credentials()["username"]:
        raise HTTPException(status_code=401, detail="Invalid or expired session. Please sign in again.")
    decoded["user_id"] = decoded["sub"]
    return decoded
