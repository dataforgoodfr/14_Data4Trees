from django.urls import path
from rest_framework import routers
from rest_framework_simplejwt.views import TokenVerifyView
from .views import (
    CookieTokenLogoutView,
    CookieTokenObtainPairView,
    CookieTokenRefreshView,
    GroupViewSet,
    UserViewSet,
    create_admin_session,
)

router = routers.DefaultRouter()
router.register(r"users", UserViewSet)
router.register(r"groups", GroupViewSet)

urlpatterns = [
    path("auth/token/", CookieTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("auth/token/refresh/", CookieTokenRefreshView.as_view(), name="token_refresh"),
    path("auth/logout/", CookieTokenLogoutView.as_view(), name="token_logout"),
    path("auth/verify/", TokenVerifyView.as_view(), name="token_verify"),
    path("admin-session/", create_admin_session, name="admin_session"),
]

urlpatterns += router.urls
