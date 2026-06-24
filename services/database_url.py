from __future__ import annotations

from sqlalchemy.engine.url import make_url


SUPPORTED_DATABASE_SCHEMES = {
    "sqlite",
    "postgresql",
    "postgresql+psycopg2",
    "postgres",
    "mysql",
    "mysql+pymysql",
}


def normalize_database_url(database_url: str) -> str:
    clean_url = str(database_url or "").strip()
    if clean_url.startswith("postgres://"):
        return "postgresql://" + clean_url[len("postgres://") :]
    return clean_url


def validate_database_url(database_url: str) -> str:
    clean_url = normalize_database_url(database_url)
    if not clean_url:
        raise ValueError("DATABASE_URL is required for database storage")

    try:
        parsed = make_url(clean_url)
    except Exception as exc:
        raise ValueError(
            "DATABASE_URL must be a SQLAlchemy database URL, for example "
            "postgresql://user:password@host:5432/dbname"
        ) from exc

    if parsed.drivername not in SUPPORTED_DATABASE_SCHEMES:
        raise ValueError(
            f"Unsupported DATABASE_URL scheme '{parsed.drivername}'. "
            "Use postgresql://user:password@host:5432/dbname for PostgreSQL; "
            "http:// URLs are not valid database connections."
        )

    if parsed.drivername.startswith("postgres") and not parsed.database:
        raise ValueError("PostgreSQL DATABASE_URL must include a database name")

    return clean_url


def mask_database_url(database_url: str) -> str:
    try:
        return make_url(normalize_database_url(database_url)).render_as_string(hide_password=True)
    except Exception:
        return str(database_url or "")
