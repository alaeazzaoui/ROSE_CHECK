from fastapi import HTTPException


def api_error(status: int, code: str, message: str) -> HTTPException:
    """Erreur renvoyée au frontend : `code` est stable et traduit côté interface,
    `message` (en français) sert pour les logs et quand le code est inconnu."""
    return HTTPException(status, {"code": code, "message": message})
