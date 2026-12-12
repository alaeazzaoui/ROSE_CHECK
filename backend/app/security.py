import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

JWT_SECRET = os.environ["JWT_SECRET"]
HMAC_SECRET = bytes.fromhex(os.environ["HMAC_SECRET"])
ENC_KEY = bytes.fromhex(os.environ["ENC_KEY"])

password_hasher = PasswordHasher()


def keyed_hash(value: str) -> bytes:
    return hmac.new(HMAC_SECRET, value.encode(), hashlib.sha256).digest()


def email_hash(email: str) -> bytes:
    return keyed_hash("email:" + email.strip().lower())


def pseudo_id(user_id: str) -> str:
    return keyed_hash("user:" + user_id).hex()


def encrypt(text: str) -> bytes:
    nonce = os.urandom(12)
    return nonce + AESGCM(ENC_KEY).encrypt(nonce, text.encode(), None)


def decrypt(data: bytes) -> str:
    return AESGCM(ENC_KEY).decrypt(data[:12], data[12:], None).decode()


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return password_hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def new_token() -> str:
    return secrets.token_urlsafe(32)


def hash_token(token: str) -> bytes:
    return hashlib.sha256(token.encode()).digest()


def create_access_token(user_id: str) -> str:
    expires = datetime.now(timezone.utc) + timedelta(hours=2)
    return jwt.encode({"sub": user_id, "exp": expires}, JWT_SECRET, algorithm="HS256")


def read_access_token(token: str) -> str:
    return jwt.decode(token, JWT_SECRET, algorithms=["HS256"])["sub"]