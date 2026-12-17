from django.test import TestCase
from django.urls import reverse
from .models import CustomUser
from django.contrib.auth.models import Permission


class UserPermissionTest(TestCase):

    def setUp(self):
        self.user_1 = CustomUser.objects.create_user(username='testuser1', password='testpass1')
        self.user_2 = CustomUser.objects.create_user(username='testuser2', password='testpass2')
        permission = Permission.objects.get(codename='add_data')
        # adding permission to both users
        self.user_1.user_permissions.add(permission)
        self.user_2.user_permissions.add(permission)
        # removing permission from user_2
        self.user_2.user_permissions.remove(permission)

    def test_user_can_data(self):
        self.assertTrue(self.user_1.has_perm('users.add_data'))
        self.assertFalse(self.user_2.has_perm('users.add_data'))


class RefreshTokenCookieTest(TestCase):
    def setUp(self):
        self.user = CustomUser.objects.create_user(
            username="token-user",
            password="token-password",
        )

    def test_login_stores_refresh_token_in_http_only_cookie(self):
        response = self.client.post(
            reverse("token_obtain_pair"),
            {"username": "token-user", "password": "token-password"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.json())
        self.assertNotIn("refresh", response.json())
        cookie = response.cookies["refresh_token"]
        self.assertTrue(cookie["httponly"])
        self.assertEqual(cookie["path"], "/api/auth/")

    def test_refresh_uses_cookie_and_logout_removes_it(self):
        login_response = self.client.post(
            reverse("token_obtain_pair"),
            {"username": "token-user", "password": "token-password"},
        )
        self.assertEqual(login_response.status_code, 200)

        refresh_response = self.client.post(reverse("token_refresh"))
        self.assertEqual(refresh_response.status_code, 200)
        self.assertIn("access", refresh_response.json())

        logout_response = self.client.post(reverse("token_logout"))
        self.assertEqual(logout_response.status_code, 204)
        self.assertEqual(logout_response.cookies["refresh_token"]["max-age"], 0)
