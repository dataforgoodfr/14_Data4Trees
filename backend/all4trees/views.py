

from django.http import JsonResponse


def health_check_view(request):
    """
    A view that returns a simple health check response.
    """
    return JsonResponse({"status": "ok"})