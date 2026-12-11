from django.contrib.auth.models import Group
from django.contrib.auth import get_user_model
from django.conf import settings
from rest_framework import permissions, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from django.contrib.auth import login
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from users.serializers import GroupSerializer, UserSerializer

REFRESH_TOKEN_COOKIE = "refresh_token"
AUTH_COOKIE_PATH = "/api/auth/"


def set_refresh_cookie(response, refresh_token):
    response.set_cookie(
        REFRESH_TOKEN_COOKIE,
        str(refresh_token),
        max_age=int(api_settings.REFRESH_TOKEN_LIFETIME.total_seconds()),
        httponly=True,
        secure=not settings.DEBUG,
        samesite="Lax",
        path=AUTH_COOKIE_PATH,
    )


class CookieTokenObtainPairView(TokenObtainPairView):
    def post(self, request, *args, **kwargs):
        response = super().post(request, *args, **kwargs)
        if response.status_code == 200:
            refresh_token = response.data.pop("refresh", None)
            if refresh_token:
                set_refresh_cookie(response, refresh_token)
        return response


class CookieTokenRefreshView(TokenRefreshView):
    def post(self, request, *args, **kwargs):
        refresh_token = request.COOKIES.get(REFRESH_TOKEN_COOKIE)
        if not refresh_token:
            return Response({"detail": "Refresh token missing."}, status=401)

        serializer = self.get_serializer(data={"refresh": refresh_token})
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            raise InvalidToken(exc.args[0]) from exc

        response_data = serializer.validated_data
        rotated_refresh_token = response_data.pop("refresh", None)
        response = Response(response_data)
        if rotated_refresh_token:
            set_refresh_cookie(response, rotated_refresh_token)
        return response


class CookieTokenLogoutView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request, *args, **kwargs):
        response = Response(status=204)
        response.delete_cookie(
            REFRESH_TOKEN_COOKIE,
            path=AUTH_COOKIE_PATH,
            samesite="Lax",
        )
        return response


class UserViewSet(viewsets.ModelViewSet):
    """
    API endpoint that allows users to be viewed or edited.
    """

    queryset = get_user_model().objects.all().order_by("-date_joined")
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAdminUser]


class GroupViewSet(viewsets.ModelViewSet):
    """
    API endpoint that allows groups to be viewed or edited.
    """

    queryset = Group.objects.all().order_by("name")
    serializer_class = GroupSerializer
    permission_classes = [permissions.IsAdminUser]


@api_view(["POST"])
@permission_classes([IsAuthenticated])
def create_admin_session(request):
    user = request.user

    if not user.is_staff:
        return Response(status=403)

    login(request, user)
    return Response({"status": "ok"})
