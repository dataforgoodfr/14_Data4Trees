
import os

from django.core.cache import cache
import json
import logging
from django.core.serializers.json import DjangoJSONEncoder
from dotenv import load_dotenv

from maps.constants import CACHE_KEY_BY_VIEW, CALCULATION_FILTERS, FILTERS, MAP, MONTH_TIMEOUT

# Load variables from .env file into os.env
load_dotenv()

logger = logging.getLogger(__name__)


def get_or_set_cached_response(cache_key, func_compute_data):
    """
    Get the cached response for a given cache key.
    If the response is not cached, compute the data using the provided function, cache it, and return the response.
    The cached response is stored for a month because few updates are expected on the data.
    """
    response = cache.get(cache_key)
    cache_hit = response is not None
    if response is None:
        data = func_compute_data()
        response = json.dumps(data, cls=DjangoJSONEncoder)
        cache.set(cache_key, response, timeout=MONTH_TIMEOUT)

    cache.touch(cache_key, timeout=MONTH_TIMEOUT) # Reset the timeout for the cache entry
    logger.info("Cache key: %s - Cache hit: %s", cache_key, cache_hit)
    return response


def clear_user_cache(user_id):
    """
    Clear the cache keys related to the map and filters for a given user.
    This is useful when data is added, removed, or modified, ensuring that the next request gets fresh data.
    """
    if user_id is None:
        logger.warning("Attempted to clear cache for a None user_id. To clear the public cache, use clear_public_cache() instead.")
    else:
        keys = [
            CACHE_KEY_BY_VIEW[MAP].format(user_id=user_id),
            CACHE_KEY_BY_VIEW[FILTERS].format(user_id=user_id),
            CACHE_KEY_BY_VIEW[CALCULATION_FILTERS].format(user_id=user_id),
        ]
        cache.delete_many(keys)


def clear_public_cache():
    """
    Clear the cache keys related to the public map and filters 
    This is useful when data is added, removed, or modified, ensuring that the next request gets fresh data.
    """
    clear_user_cache("public")