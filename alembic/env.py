import os
import sys
from logging.config import fileConfig

from sqlalchemy import create_engine

from alembic import context

# Adiciona o diretório raiz ao path para conseguir importar os modelos
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app.database import Base
from app.models import (  # noqa
    activity,
    custom_lists,
    email_verification,
    external_api_cache,
    follow,
    game,
    game_provider_id,
    itch_account,
    password_reset,
    patch_note,
    steam_account,
    sync_job,
    tierlist,
    user,
    user_game,
    user_game_achievement,
    user_game_board,
    user_game_review,
    user_game_session,
)

target_metadata = Base.metadata

# Objecto de configuração do Alembic
config = context.config

# Logging
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# URL do banco
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./visualmemory.db")


def run_migrations_offline():
    """Modo offline: gera SQL sem ligar ao banco."""
    context.configure(
        url=DATABASE_URL,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        render_as_batch=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():
    """Modo online: liga ao banco e executa as migrações."""
    supplied_connection = config.attributes.get("connection")
    if supplied_connection is not None:
        context.configure(
            connection=supplied_connection,
            target_metadata=target_metadata,
            render_as_batch=True,
        )
        with context.begin_transaction():
            context.run_migrations()
        return

    if DATABASE_URL.startswith("sqlite"):
        connectable = create_engine(
            DATABASE_URL,
            connect_args={"check_same_thread": False},
        )
    else:
        connectable = create_engine(DATABASE_URL)

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            render_as_batch=True,
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
