import json
import shutil
import logging
from typing import ClassVar
from pathlib import Path
from unittest.mock import Mock, patch

import pandas as pd
from django.contrib.auth.models import Permission
from django.contrib.auth import get_user_model
from django.core.cache import caches
from django.test import TestCase, SimpleTestCase, override_settings
from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from rest_framework.test import APIClient, APIRequestFactory
from rest_framework_simplejwt.tokens import RefreshToken

from maps.stats import mrp_mean
from maps.views import map_view


logger = logging.getLogger(__name__)

@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        }
    }
)
class MapViewCacheTest(SimpleTestCase):
    def setUp(self):
        caches["default"].clear()
        self.addCleanup(caches["default"].clear)

    @patch("maps.views.get_user_map")
    def test_style_response_caches(self, get_user_map):
        user_map = Mock()
        user_map.handle_request.return_value = {
            "date": pd.Timestamp("2024-01-02T03:04:05")
        }
        get_user_map.return_value = user_map
        request_factory = APIRequestFactory()

        first_response = map_view(request_factory.get("/api/maps/style.json"), "style")
        second_response = map_view(request_factory.get("/api/maps/style.json"), "style")
        logger.info(f"First response: {first_response.content}")
        expected = {"date": "2024-01-02T03:04:05"}
        self.assertEqual(json.loads(first_response.content), expected)
        self.assertEqual(json.loads(second_response.content), expected)
        self.assertEqual(first_response["Content-Type"], "application/json")
        get_user_map.assert_called_once()
        user_map.handle_request.assert_called_once_with("GET", "style", b"")


class SerializationTest(SimpleTestCase):
    def test_mrp_mean_returns_json_serializable_values(self):
        df = pd.DataFrame(
            {
                "value": [1.0, 2.0, 3.0],
                "stratum": ["a", "b", "a"],
            }
        )
        result = mrp_mean(df, {"a": 1.0, "b": 1.0})

        payload = json.dumps(result)

        self.assertIn('"value"', payload)
        self.assertIn('"error"', payload)


class DatapackageTest(TestCase):

    CATALOG_DIR: ClassVar[str] = 'catalog/test'
    TEST_DATA_DIR: ClassVar[Path] = Path(__file__).parent / 'fixtures'
    KOBOTOOLBOX_FORM: ClassVar[str] = 'kobotoolbox_inquiry.xlsx'
    KOBOTOOLBOX_DATA: ClassVar[str] = 'kobotoolbox_data.xlsx'
    
    
    def setUp(self):
        self.client = APIClient()
        user = self.get_user_with_permissions(
            username="testuser", 
            password="pass", 
            permissions=["add_data", "delete_data", "change_data"]
        )
        token = self.get_jwt_for_user(user)
        self.authenticate_user(token)
        caches["default"].clear()
        self.addCleanup(caches["default"].clear)

    def tearDown(self):
        try:
            shutil.rmtree(self.CATALOG_DIR)
        except OSError:
            pass 

    def get_user_with_permissions(self, username: str, password: str, permissions: list[str]):
        user, _ = get_user_model().objects.get_or_create(username=username, password=password)
        for permission in permissions:
            permission = Permission.objects.get(codename=permission)
            user.user_permissions.add(permission)
        return user

    def get_jwt_for_user(self, user):
        refresh = RefreshToken.for_user(user)
        return str(refresh.access_token)

    def authenticate_user(self, token):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def manage_file_resource(self, method: str, file_content: str | bytes):
        file_data: dict = self.format_file_data_for_post_request(file_content, "file.csv")
        self.manage_resources(method, 'file', file_data)

    def manage_kobotoolbox_resources(self, method: str):
        data_content = self.get_kobotoolbox_file_content(self.KOBOTOOLBOX_DATA)
        file_data = {"data": data_content}
        if method in ["add", "remove"]:
            form_content = self.get_kobotoolbox_file_content(self.KOBOTOOLBOX_FORM)
            file_data["form"] = form_content
        self.manage_resources(method, 'kobotoolbox', file_data)
        
    def manage_resources(self, method: str, resource_type: str, file_data: dict):
        response = self.send_post_request_for_resources(f"maps-{method}-data", resource_type, file_data)
        logger.info(f"Response: {response}")
        self.assertEqual(response.status_code, 200)

    def manage_foreign_keys(self, method: str, from_: str, to: str, pairs: list[str] = list()):
        fk_data = {"from": from_, "to": to, "pairs": pairs}
        response = self.send_post_request_for_foreign_keys(f"maps-{method}-fk", fk_data)
        logger.info(f"Response: {response}")
        self.assertEqual(response.status_code, 200)

    @staticmethod
    def format_file_data_for_post_request(file_content: str | bytes, filename: str) -> dict[str, SimpleUploadedFile]:
        if isinstance(file_content, str):
            file_content = file_content.encode()
        uploaded_file =  SimpleUploadedFile(
            name=filename,
            content=file_content,
            content_type='multipart/form-data'
        )
        return {"data": uploaded_file}

    def get_kobotoolbox_file_content(self, filename: str) -> bytes:
        file = self.TEST_DATA_DIR / filename
        with open(file, "rb") as f:
            return SimpleUploadedFile(
                filename, 
                f.read(), 
                content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            )
            
    def send_post_request_for_resources(self, url_name: str, resource_type: str, file_data: dict):
        data = {'resource_type': resource_type, 'package': self.CATALOG_DIR} | file_data
        return self.client.post(reverse(url_name), data, format='multipart')

    def send_post_request_for_foreign_keys(self, url_name: str, fk_data: dict):
        data = {'package': self.CATALOG_DIR} | fk_data
        return self.client.post(reverse(url_name), json.dumps(data), content_type='application/json')

    ##########################################
    # TEST CASES FOR MANAGEMENT OF FILE RESOURCES
    ##########################################

    def test_add_resource_from_file_with_ascii_content(self):
        file_content = b'col_1,col_2\nvalue1,value2'
        self.manage_file_resource('add', file_content)

    def test_add_resource_from_file_with_ut8_content(self):
        file_content = 'col_1,col_2\néàë,-°$'.encode()
        self.manage_file_resource('add', file_content)

    def test_add_resource_from_file_with_weird_byte(self):
        file_content = b"id,name\n1,John\n2,Ana\n3,Bob\x96\n"  # 0x96 is typical Windows-1252 dash
        self.manage_file_resource('add', file_content)
        
    def test_file_mixed_encodings(self):
        part_utf8 = "id,name,city\n1,Élodie,Paris\n".encode("utf-8")
        part_latin1 = "2,José,Lisboa\n3,François,Lyon\n".encode("latin-1")
        file_content = part_utf8 + part_latin1
        self.manage_file_resource('add', file_content)

    def test_remove_resource_from_file(self):
        file_content = b'col_1,col_2\nvalue1,value2'
        self.manage_file_resource('add', file_content)
        self.manage_file_resource('remove', file_content)

    def test_append_data_to_resource_from_file(self):
        file_content = b'col_1,col_2\nvalue1,value2'
        self.manage_file_resource('add', file_content)
        self.manage_file_resource('append', file_content)

    def test_append_data_returns_duplicate_rows(self):
        file_content = b'col_1,col_2\nvalue1,value2\n'
        self.manage_file_resource('add', file_content)

        file_data = self.format_file_data_for_post_request(file_content, "file.csv")
        response = self.send_post_request_for_resources(
            "maps-append-data", "file", file_data
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["success"], True)
        self.assertEqual(
            response.json()["duplicates"],
            {"file": [{"col_1": "value1", "col_2": "value2"}]},
        )

    def test_replace_data_in_resource_from_file(self):
        file_content = b'col_1,col_2\nvalue1,value2'
        self.manage_file_resource('add', file_content)
        self.manage_file_resource('replace', file_content)

    ##########################################
    # TEST CASES FOR MANAGEMENT OF KOBOTOOLBOX RESOURCES
    ##########################################

    def test_add_remove_replace_append_kobotoolbox_resource(self):
        self.manage_kobotoolbox_resources('add')
        self.manage_foreign_keys('remove', 'reg', 'inventaire_id')
        self.manage_foreign_keys('add', 'reg', 'inventaire_id', list(['parent_id', '_id']))
        self.manage_foreign_keys('remove', 'reg', 'inventaire_id')
        self.manage_foreign_keys('remove', 'ind', 'inventaire_id')
        self.manage_foreign_keys('remove', 'tsbf_001', 'inventaire_id')
        self.manage_foreign_keys('remove', 'barba_001', 'inventaire_id')
        self.manage_foreign_keys('remove', 'barbb_001', 'inventaire_id')
        self.manage_foreign_keys('remove', 'barbc_001', 'inventaire_id')
        self.manage_foreign_keys('remove', 'barbd_001', 'inventaire_id')
        self.manage_kobotoolbox_resources('remove')
        self.manage_kobotoolbox_resources('add')
        self.manage_kobotoolbox_resources('replace')
        self.manage_kobotoolbox_resources('append')