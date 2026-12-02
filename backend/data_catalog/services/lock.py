from contextlib import contextmanager
from django.conf import settings

if settings.DATABASES["default"]["ENGINE"] == "django.db.backends.postgresql":
    import pglock

from django.db import connections, transaction

import logging

logger = logging.getLogger(__name__)

@contextmanager
def catalog_lock(key: str, using: str = "default"):
    if connections[using].vendor != "postgresql":
        logger.warning("Database is not PostgreSQL. Locking is not supported. Proceeding without lock.")
        yield
        return

    with transaction.atomic(using=using):
        with pglock.advisory(f"catalog:{key}", xact=True, using=using):
            logger.info("Acquired lock for key: %s", key)
            yield