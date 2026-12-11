# Data4Trees / All4Trees --- Configuration Clever Cloud

> **Document de référence --- Dernière mise à jour le 1er décembre 2026**\
> Ce document rassemble toutes les informations concernant le déploiement effectué sur CleverCloud :
> la stack applicative, les ocnfigurations de chaque applications et une explication de chacune des décisions prises. 
> Ce document doit obligatoirement être lu avant toute modification de la configuration du projet All4Trees sur CleverCloud.
>
> Document rédigé par Arnaud Fournier

## 1. Architecture générale

Le déploiement de production repose sur des applications Clever Cloud
séparées :

-   **14-all4Trees-backend** : application Python native Clever Cloud pour le backend Django.
-   **14-all4Trees-frontend** : application Clever Cloud Static pour le frontend React.
-   **all4trees-PostgreSQL** : add-on base de données PostgreSQL managé par Clever Cloud.
-   **all4trees-data-catalog** : add-on Clever Cloud FS Bucket, système de fichier persistant monté dans le backend pour stocker le catalogue de données.
-   **all4trees-catalog-init** : application Task Clever Cloud,
    exécutée une seule fois pour initialiser le catalogue (voir [./backend/Makefile](./backend/Makefile))
-   **all4trees-backend-task** : application Task Clever Cloud, pour éxecuter des commandes ponctuelles (migrations, creation de bases, de user, etc.)

Le dépôt principal est `https://github.com/dataforgoodfr/14_Data4Trees`, et les applications pointent sur une branche de release `all4trees-release/1.0.0`.

Principes retenus :

-   Pas de Kubernetes (politique DataForGood)
-   Pas de Dockerization (Persistence du catalog de fichiers parquet n'était pas possible)
-   Addon PostgreSQL pour la base de données Django.
-   Addon FS Bucket pour la persistence des fichiers `parquet` du catalog.
-   Initialisation du catalogue via une tâche Clever Cloud ponctuelle.
-   Frontend et backend séparés, avec un domaine commun (`cleverapps.all4trees.org`)

## 2. Applications Clever Cloud

### 2.1 Backend Django

#### Informations générales 

  ----------------------------------------------------------------------------------------
 | Propriété                               | Valeur connue                                |
 | --------------------------------------- | -------------------------------------------- |
 | Nom                                     | `14-all4Trees-backend`                       |
 | Type                                    |  Application Python                          |
 | Scaling                                 | S ( 2 CPUs, 2 GiB RAM)                       |
 | Dossier de l'application                | `backend`                                    |
 | URL du domaine                          | `cleverapps.all4trees.org`                   |
 | Région                                  | Paris, France (infra:clever-cloud)           |
 | Routes                                  | `/api`,`/admin`,`/static`                    |
 | Version de Python                       | `3.14`                                       |
 | Version de Django                       | `5.2.19`                                     |
 | Serveur HTTP (WSGI)                     | Gunicorn                                     | 
 | Port                                    | `8080`                                       |
 | Addons                                  | all4trees-data-catalog, all4trees-PostgreSQL |
  ----------------------------------------------------------------------------------------

Le backend expose notamment : - les API sous `/api/` ; -
l'administration Django sous `/admin/` ; - les fichiers statiques Django
sous `/static/`.

#### Variables d'environnement

Les noms et valeurs non sensibles ci-dessous correspondent aux
paramètres communiqués. Les secrets ne sont pas inclus.

 ----------------------------------------------------------------------------------------------------------------------------
|          Variable             |            Valeur / forme connue                 |                  Rôle                   |
| ----------------------------- | ------------------------------------------------ | --------------------------------------- |
| `DJANGO_SECRET_KEY`           | `<Secret>`                                       | Clé cryptographique Django.             |
| `DEBUG`                       | `False`                                          | Désactive le mode debug                 |
| `DJANGO_ALLOWED_HOSTS`        | `cleverapps.all4trees.org,localhost,127.0.0.1`   | Hôtes HTTP acceptés par Django.         |
| `DJANGO_CORS_ALLOWED_ORIGINS` | `https://cleverapps.all4trees.org`               | Origines frontend autorisées à effectuer des requêtes CORS. |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | `https://cleverapps.all4trees.org`               | Origines HTTPS de confiance pour les requêtes protégées CSRF. |
| `DATABASE_URL`                | `<POSTGRESQL_HOST>`                              | Connexion Django à PostgreSQL.           |
| `CC_FS_BUCKET`                | `backend/catalog:<FS_BUCKET_URL>`                | Monte le FS Bucket dans le conteneur backend au chemin `/catalog`. |
| `CC_APP_FOLDER`               | `backend`                                        | Indique le sous-dossier de l'application dans le dépôt. |
| `CC_PYTHON_VERSION`           | `3.14`                                           | Version majeure de Python utilisée par Clever Cloud. |
| `CC_PRE_RUN_HOOK`    | `cd backend && uv run python manage.py migrate --noinput && uv run python manage.py collectstatic --noinput`   | Commande exécutée avant le build de l'application : effectue les migrations éventuelles et collecte les fichiers statiques | 
| `CC_PYTHON_UV_RUN_COMMAND`    | `uv run gunicorn --bind 0.0.0.0:8080 --workers 5 --threads 1 --timeout 120 --access-logfile  --error-logfile - all4trees.wsgi:application`                                      | Commande de démarrage. `uv run` utilise l'environnement et le lockfile du projet ; Gunicorn sert l'application WSGI Django.|
 ----------------------------------------------------------------------------------------------------------------------------

**Remarques sur les variables Django :**

-   Les variables `DJANGO_ALLOWED_HOSTS`, `DJANGO_CORS_ALLOWED_ORIGINS`
    et `DJANGO_CSRF_TRUSTED_ORIGINS` sont lues par [le fichier settings.py](./backend/all4trees/settings.py)
-   `FS_BUCKET_URL` et `POSTGRESQL_HOST` sont fournies par les add-ons CleverCloud. 
-   La commande `CC_PYTHON_UV_RUN_COMMAND` utilisant Gunicorn a été configurée avec l'aide de l'article suivant : [https://djangoproject.in/blog/gunicorn-configuration/#worker-classes-sync-gthread-and-uvicorn](https://djangoproject.in/blog/gunicorn-configuration/#worker-classes-sync-gthread-and-uvicorn)
-    

### 2.2 Frontend React Static

#### Informations générales 

 -------------------------------------------------------------------
| Propriété                    | Valeur connue                      |
| ---------------------------- | ---------------------------------- |
| Nom                          | `14-all4Trees-frontend`            |
| Type                         | Application Static                 |
| Scaling                      | XS ( 1 CPUs, 1 GiB RAM)            |
| Dossier de l'application     | `webapp`                           |
| URL du Domaine               | `cleverapps.all4trees.org`         |
| Région                       | Paris, France (infra:clever-cloud) |
| Routes                       | `/`                                |
| Outil de build               | Vite                               |
| Version de Vite              | `7.2.0`                            |
| Version de React             | `19.2.0`                           |
| Addons                       | Aucun                              |
 -------------------------------------------------------------------

#### Variable d'environnement

 -----------------------------------------------------------------------------------------------------------------------
| Variable               | Valeur                                      | Rôle                                           |
| ---------------------- | ------------------------------------------- | ---------------------------------------------- |
| `CC_APP_FOLDER`        | `webapp`                                    | Dossier de l'application frontend.             |
| `CC_BUILD_COMMAND`     | `npm ci && npm run build`                   | Commande exécutée pour construire le site.     |
| `CC_TROUBLESHOOT`      | `false`                                      | Active les outils de diagnostic Clever Cloud. |
| `CC_WEBROOT`           | `dist`                                      | Dossier servi après compilation.               |
| `SERVER_FALLBACK_PAGE` | `./dist/index.html`                         | Page de secours pour le routage SPA.           |
| `VITE_API_URL`         | `https://cleverapps.all4trees.org/api`      | URL publique de l'API intégrée au bundle.      |
 -----------------------------------------------------------------------------------------------------------------------


### 2.3 Addon PostgreSQL

#### Informations générales 

 -------------------------------------------------------------------
| Propriété                    | Valeur connue                      |
| ---------------------------- | ---------------------------------- |
| Nom                          | `all4Trees-PostgreSQL`             | 
| Type                         | Addon                              |
| Scaling                      | XXS Tiny Space (512 MB Max)        |
| Addon ID                     | `postgresql_22022985-9d3d-4dcc-aca6-c8ea7ec78899`         |
| Région                       | Paris, France (infra:clever-cloud) |
| Applications                 | 14-all4trees-backend, all4trees-superuser-init |
 -------------------------------------------------------------------

La base de données est un service PostgreSQL managé Clever Cloud.

-   Le backend s'y connecte via `DATABASE_URL`.
-   La valeur complète de `DATABASE_URL` est confidentielle et n'est pas
    reproduite ici.
-   Les migrations Django sont appliquées par le `CC_PRE_RUN_HOOK` (cf section 2.1 Variables d'environnement)
-   La base n'est pas embarquée dans le conteneur backend.

### 2.4 Addon FS Bucket


#### Informations générales 

 -------------------------------------------------------------------
| Propriété                    | Valeur connue                      |
| ---------------------------- | ---------------------------------- |
| Nom                          | `all4Trees-data-catalog`             | 
| Type                         | Addon            |
| Plan                         | BASIC (100 MB Free + 1.65€/GB/month)        |
| Addon ID                     | `postgresql_22022985-9d3d-4dcc-aca6-c8ea7ec78899`         |
| Région                       | Paris, France (infra:clever-cloud) |
| Applications                 | 14-all4trees-backend, all4trees-catalog-init |
 -------------------------------------------------------------------

Les données d'All4trees sont stockées sous la forme de fichiers `.parquet`, regroupés dans un dossier `catalog/`.
Comme les applications natives n'ont pas de stockage persistent garanti, nous sommes passés par l'add-on FS Bucket comme le préconise [la documentation Clever Cloud](https://www.clever.cloud/developers/doc/deploy/storage/fs-bucket/).

**Information Importante**
Le FS Bucket n'est pas un disque local : c'est un système de fichiers monté sur le réseau et partagé entre les instances de ton application.

Clever Cloud précise notamment que :
- Plusieurs instances peuvent accéder simultanément aux mêmes fichiers.
- Le stockage réseau présente des contraintes propres aux systèmes de fichiers distribués.
- Les accès concurrents en écriture peuvent entraîner une corruption des données.

Le code actuel protège contre les écritures concurrentes à l'intérieur d'un fichier, mais **il ne garantit pas la cohérence des modifications métier.**

Un lock doit être configuré dans l'application Django pour garantir l'intégrité des données (voir https://github.com/dataforgoodfr/14_Data4Trees/issues/248)


### 2.5 Task Clever Cloud --- initialisation du catalogue

#### Informations générales 

 -------------------------------------------------------------------
| Propriété                    | Valeur connue                      |
| ---------------------------- | ---------------------------------- |
| Nom                          | `all4Trees-catalog-init`           | 
| Type                         | Python Task                        |
| Scaling                      | XS ( 1 CPUs, 1 GiB RAM)            |
| Région                       | Paris, France (infra:clever-cloud) |
| Addon                        | all4trees-data-catalog             |
 -------------------------------------------------------------------

Une application Task Clever Cloud a été créée pour initialiser le
catalogue sur le FS Bucket. Elle est destinée à être exécutée
ponctuellement, et non à chaque démarrage du backend.

#### Variables d'environnement :

 ----------------------------------------------------------------------------------------------------------------------------
| Variable            | Valeur / forme connue       | Rôle                                           |
| ------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `CC_FS_BUCKET`       | `backend/catalog:<FS_BUCKET_URL>`                           | Monte le bucket dans le contexte de la Task sous `backend/catalog` |
| `CC_PYTHON_VERSION`  | `3.14`                                                      | Version de Python de la Task.                  |
| `CC_RUN_COMMAND`     | `cd backend && uv run --with awscli bash ./init-catalog.sh` | Commande d'exécution de la Task.               |
| S3_ACCESS_KEY_ID     | `<Secret>`                                                  | Identifiant de l'accès S3 | 
| S3_SECRET_ACCESS_KEY | `<Secret>`                                                  | Clé d'accès au Bucket S3 | 
 ----------------------------------------------------------------------------------------------------------------------------

La Task s'exécute dans la même région et la même organisation que le
backend/FS Bucket.

#### Script `backend/init-catalog.sh`

Le script a été conçu pour être idempotent et protéger les données déjà
présentes. Son comportement :

1.  Si `catalog/.initialized` existe, il quitte sans réinitialiser.
2.  Sinon, s'il trouve déjà des fichiers `*.parquet` sous `catalog`, il
    considère que le catalogue existe déjà, crée `.initialized` et
    quitte (rétro-compatibilité avec Coolify)
3.  Si le catalog de données est absent, il exécute `make catalog`.
4.  Il crée le marqueur `catalog/.initialized`.

Le script utilise AWS CLI via `uv run --with awscli`. La commande AWS
d'origine du Dockerfile n'a pas été modifiée.

L'initialisation du catalogue n'est pas dans
`CC_PRE_RUN_HOOK`. Cela évite de télécharger ou reconstruire des
centaines de fichiers à chaque redémarrage ou déploiement.

### 2.6 Task Clever Cloud --- Commande ponctuelle

#### Informations générales 

 -------------------------------------------------------------------
| Propriété                    | Valeur connue                      |
| ---------------------------- | ---------------------------------- |
| Nom                          | `all4Trees-backend-task`         | 
| Type                         | Python Task                        |
| Plan                         | XS  ( 1 CPUs, 1 GiB RAM)           |
| Région                       | Paris, France (infra:clever-cloud) |
| Addon                        | all4trees-PostgreSQL               |
 -------------------------------------------------------------------

Une application Task Clever Cloud a été créée pour initialiser l'utilisateur admin de Django dans postgreSQL.
Elle n'est pas vouée à être excutée une nouvelle fois, sauf réinitialisation de la base de données.
Cette tâche peut être réutilisée pour exécuter des commandes ponctuelles et nécessaires avant tout déploiement.

#### Variables d'environnement

 ---------------------------------------------------------------------------------------------------------------------------------------------------------------
| Variable                    | Valeur / forme connue                                                      |Rôle                                                |
| --------------------------- | -------------------------------------------------------------------------- | -------------------------------------------------- |
| `CC_PYTHON_VERSION`         | `3.14`                                                                     | Version de Python utilisée par la Task. 
| `CC_RUN_COMMAND`            | `uv run --directory backend python -u manage.py createsuperuser --noinput` | Exemple de commande (création du superutilisateur) |
| `DATABASE_URL`              | `<DATABASE_URL>`                                                           | Connexion à PostgreSQL.                            |
| `DJANGO_SECRET_KEY`         | `<DJANGO_SECRET_KEY>`                                                      | Clé cryptographique Django.                        |
| `DJANGO_SUPERUSER_EMAIL`    | `<DJANGO_SUPERUSER_EMAIL>`                                                 | Adresse électronique du superutilisateur.          |
| `DJANGO_SUPERUSER_PASSWORD` | `<DJANGO_SUPERUSER_PASSWORD>`                                              | Mot de passe du superutilisateur.                  |
| `DJANGO_SUPERUSER_USERNAME` | `<DJANGO_SUPERUSER_USERNAME>`                                              | Nom du superutilisateur Django.                    |
 ---------------------------------------------------------------------------------------------------------------------------------------------------------------

## 3. Routage par domaine et chemins

Un seul domaine public est utilisée pour le frontend et le backend.

``` text
https://cleverapps.all4trees.org
```

Des routes ont été configurées dans CleverCloud (voir application backend, 'Domain Names'), qui redirigent vers les services correspondant.

### 3.1 Routage cible

 -----------------------------------------------------------------------------------------------------------------------
| Domaine + chemin                            | Application cible | Fonction                                            |
| ------------------------------------------- | ----------------- | --------------------------------------------------- |
| `https://cleverapps.all4trees.org/`         | Frontend Static   | Application web                                     |
| `https://cleverapps.all4trees.org/api/`     | Backend Django    | API                                                 |
| `https://cleverapps.all4trees.org/admin/`   | Backend Django    | Administration Django                               |
| `https://cleverapps.all4trees.org/static/`  | Backend Django    | CSS, JavaScript et autres fichiers statiques Django |
 -----------------------------------------------------------------------------------------------------------------------

Les règles `/admin/` et `/static/` sont nécessaires parce que ces
chemins ne sont pas inclus dans `/api/`.

### 3.2 Configuration des URLs côté navigateur

Avec le domaine commun :

``` env
VITE_API_URL=https://cleverapps.all4trees.org/api
```

Exemples d'URLs attendues :

``` text
API :          https://cleverapps.all4trees.org/api/...
Map style :    https://cleverapps.all4trees.org/api/maps/style.json
Filtres :      https://cleverapps.all4trees.org/api/maps/get-filters/
Django Admin : https://cleverapps.all4trees.org/admin/
Static Admin : https://cleverapps.all4trees.org/static/admin/...
```

### 3.3 Fichiers statiques Django

Configuration Django :

``` python
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / STATIC_URL
```

WhiteNoise est installé et utilisé pour servir les fichiers statiques
collectés. Le hook pré-démarrage exécute `collectstatic`.


## 4. Workflow de release

Les applications CleverCloud sont reliées à une branche spécifique du dépôt Git.
Pour le première release, les applications vont être reliées à la branche `release/1.0.0`.
Ainsi, pour les release successives, voici le workflow à adopter :

### 4.1 Fusion des PR sur la branche main

La branche principale `main` regroupe tous les derniers commits.
Avant toute nouvelle release, tous les commits nécessaire à la release doivent être présents sur cette branche.

### 4.2 Création d'une branche de release

La prochaine étape consiste à créer une nouvelle branche de release.
Les versions doivent respecter le [Semantic Versioning](https://semver.org/).
Par exemple, pour une release incompatible avec les versions précédentes, on pourrait créer la branche `release/2.0.0`

### 4.3 (Optionnel) Exécution d'une tâche ponctuelle

Si la release MAJEURE nécessite de modifier la base de données, ou tout autre action nécessitant d'exécuter une commande spécifique, on peut passer par la tâche `all4trees-backend-task`.

#### Exemple: Création d'une table de cache.

La nouvelle release inclut un mécanisme de cache dans Django, qui nécessite la création d'une table de cache dans PostgreSQL.
Django fournit la commande `python manage.py createcachetable` pour créer cette table à partir de la configuration dans `settings.py`.

Pour exécuter cette tâche, voici l'ordre des opérations à effetuer dans `all4trees-backend-task`:
1. Dans l'onglet `Environment variables`, modifier la valeur de `CC_RUN_COMMAND` : `uv run --directory backend python -u manage.py createcachetable`
2. Dans l'onglet `Information`, modifier la branche de déploiement vers `release/2.0.0`
3. Dans `Overview`, appuyer sur `RE-BUILD AND START` pour exécuter la tâche.
4. Si tout se passe bien, on peut stopper l'application.

### 4.4 Déploiement de `14-all4trees-backend`

Une fois que le backend est prêt à être redéployer, il suffit de canger la branche suivie dans `Information` et de faire un `RE-BUILD AND START`.

### 4.5 Déploiement de `14-all4trees-frontend`

Idem pour le frontend.

------------------------------------------------------------------------

