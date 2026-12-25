import time
import os
import jwt
import secrets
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

def verify_authenticated_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_scheme)) -> Dict[str, Any]:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Please sign in.")
    decoded = decode_access_token(credentials.credentials)
    if not decoded or decoded.get("sub") != get_admin_credentials()["username"]:
        raise HTTPException(status_code=401, detail="Invalid or expired session. Please sign in again.")
    decoded["user_id"] = decoded["sub"]
    return decoded
