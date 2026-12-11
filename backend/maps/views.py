import logging

from django.contrib.auth.decorators import permission_required
from django.http import HttpResponse, JsonResponse, request
from rest_framework.decorators import api_view, permission_classes, authentication_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework import status
from rest_framework_simplejwt.authentication import JWTAuthentication


from . import stats
from .constants import FILTERS, LAYER_INVENTAIRE_FOR, MAP, STYLE_PATH, CACHE_KEY_BY_VIEW, CALCULATION_FILTERS
from .datapackage_manager import DatapackageManager
from .services.cache import clear_public_cache, clear_user_cache, get_or_set_cached_response
from .services.user_map import get_user_map
from .services.filters import get_all4trees_filters
from .services.calculation_filters import get_calculation_filters

@api_view(['GET', 'POST'])
@authentication_classes([JWTAuthentication])
def map_view(request, subpath):
    if subpath != STYLE_PATH:
        response = get_user_map(request.user).handle_request(
            request.method,
            subpath,
            request.body,
        )
        return JsonResponse(response)

    else:
        cache_key = CACHE_KEY_BY_VIEW[MAP].format(user_id=request.user.id or "public")
        response = get_or_set_cached_response(
            cache_key,
            lambda: get_user_map(request.user).handle_request(request.method, subpath, request.body)
        )
        return HttpResponse(response, content_type="application/json")

@api_view(['GET'])
@authentication_classes([JWTAuthentication])
def dashboard_view(request, layer_id):
    data = get_user_map(request.user).handle_request(
        'POST',
        layer_id,
        request.body
    )

    if (layer_id == LAYER_INVENTAIRE_FOR):
        result = stats.compute_aggregation(data)
        return JsonResponse(result)

    return Response({
        "error": f'Layer "{layer_id}" not yet supported'
    }, status=status.HTTP_501_NOT_IMPLEMENTED)

@api_view(['GET'])
@authentication_classes([JWTAuthentication])
def get_filters(request):
    """
    Return filters values to be used frontend side for coordo filtering.
    Cache the response for a month to avoid recomputing the filters on every request.
    """
    cache_key = CACHE_KEY_BY_VIEW[FILTERS].format(user_id=request.user.id or "public")
    response = get_or_set_cached_response(
        cache_key,
        lambda: get_all4trees_filters(get_user_map(request.user))
    )
    return HttpResponse(response, content_type="application/json")

@api_view(['GET'])
@authentication_classes([JWTAuthentication])
def get_calculation_filters_view(request):
    """
    Return the options of the enquete layer's calculation filters,
    which restrict the raw rows before the layer aggregates them.
    """
    cache_key = CACHE_KEY_BY_VIEW[CALCULATION_FILTERS].format(user_id=request.user.id or "public")
    response = get_or_set_cached_response(
        cache_key,
        lambda: get_calculation_filters()
    )
    return HttpResponse(response, content_type="application/json")

@api_view(["POST"])
@permission_classes([IsAuthenticated])
@permission_required("users.add_data")
def add_resources_view(request):
    """
    View for adding a file / Kobotoolbox files (creating the corresponding resource(s)) to a DataPackage.
    """
    return DatapackageManager(request).add_resources()


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@permission_required("users.delete_data")
def remove_resources_view(request):
    """
    View for removing resource(s) corresponding to a file / Kobotoolbox files in a DataPackage.
    """
    return DatapackageManager(request).remove_resources()


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@permission_required("users.change_data")
def append_data_view(request):
    """
    View for appending the data contained in a file / Kobotoolbox file to the corresponding resources of a DataPackage.
    """
    return DatapackageManager(request).append_data()


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@permission_required("users.change_data")
def replace_data_view(request):
    """
    View for removing the data contained in a file from the corresponding resources of a DataPackage.
    """
    return DatapackageManager(request).replace_data()


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@permission_required("users.add_data")
def add_foreign_key_view(request):
    """
    View for adding a foreign key to a DataPackage.
    """
    return DatapackageManager(request).add_foreign_key()


@api_view(["POST"])
@permission_classes([IsAuthenticated])
@permission_required("users.add_data")
def remove_foreign_key_view(request):
    """
    View for adding a foreign key to a DataPackage.
    """
    return DatapackageManager(request).remove_foreign_key()
