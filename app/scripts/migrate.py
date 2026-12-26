"""Executa migrações serializadas de forma segura para PostgreSQL e PgBouncer."""

import logging
import time

from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import create_engine, text

from alembic import command
from app.database import DATABASE_URL

logger = logging.getLogger("visualmemory.migrate")

# Novo ID usando lock transacional (pg_try_advisory_xact_lock) para nunca
# vazar sessões no PgBouncer (Transaction Pooler) nem colidir com locks antigos.
LOCK_ID = 861_947_236
LOCK_WAIT_SECONDS = 20


def _is_at_head(connection, config: Config) -> bool:
    script = ScriptDirectory.from_config(config)
    heads = set(script.get_heads())
    context = MigrationContext.configure(connection)
    current = set(context.get_current_heads())
    return bool(heads) and current == heads


def _acquire_xact_lock(connection) -> bool:
    deadline = time.monotonic() + LOCK_WAIT_SECONDS
    while True:
        acquired = connection.execute(
            text("SELECT pg_try_advisory_xact_lock(:lock_id)"),
            {"lock_id": LOCK_ID},
        ).scalar()
        if acquired:
            return True
        if time.monotonic() >= deadline:
            return False
        connection.rollback()
        time.sleep(0.5)


def main() -> None:
    config = Config("alembic.ini")
    engine = create_engine(DATABASE_URL)
    with engine.connect() as connection:
        if _is_at_head(connection, config):
            logger.info("Banco já está na revisão head; pulando migração.")
            return

        is_postgresql = connection.dialect.name == "postgresql"
        if is_postgresql:
            connection.rollback()
            if not _acquire_xact_lock(connection):
                raise RuntimeError(
                    "Não foi possível obter o lock transacional de migração dentro do tempo limite."
                )
            # Revalida após obter o lock (outro deploy pode ter acabado de migrar)
            if _is_at_head(connection, config):
                connection.commit()
                return
            connection.execute(text("SET LOCAL statement_timeout = '120s'"))

        config.attributes["connection"] = connection
        command.upgrade(config, "head")
        if connection.in_transaction():
            connection.commit()


if __name__ == "__main__":
    main()

