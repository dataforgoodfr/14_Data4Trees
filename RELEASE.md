# Workflow de release

Les applications CleverCloud sont reliées à une branche spécifique du dépôt Git.
Pour le première release, les applications vont être reliées à la branche `release/1.0.0`.
Ainsi, pour les release successives, voici le workflow à adopter :

## 1 Fusion des PR sur la branche main

La branche principale `main` regroupe tous les derniers commits.
Avant toute nouvelle release, tous les commits nécessaire à la release doivent être présents sur cette branche.

## 2 Création d'une branche de release

La prochaine étape consiste à créer une nouvelle branche de release.
Les versions doivent respecter le [Semantic Versioning](https://semver.org/).
Par exemple, pour une release incompatible avec les versions précédentes, on pourrait créer la branche `release/2.0.0`

## 3 (Optionnel) Exécution d'une tâche ponctuelle

Si la release MAJEURE nécessite de modifier la base de données, ou tout autre action nécessitant d'exécuter une commande spécifique, on peut passer par la tâche `all4trees-backend-task`.

### Exemple: Création d'une table de cache.

La nouvelle release inclut un mécanisme de cache dans Django, qui nécessite la création d'une table de cache dans PostgreSQL.
Django fournit la commande `python manage.py createcachetable` pour créer cette table à partir de la configuration dans `settings.py`.

Pour exécuter cette tâche, voici l'ordre des opérations à effetuer dans `all4trees-backend-task`:
1. Dans l'onglet `Environment variables`, modifier la valeur de `CC_RUN_COMMAND` : `uv run --directory backend python -u manage.py createcachetable`
2. Dans l'onglet `Information`, modifier la branche de déploiement vers `release/2.0.0`
3. Dans `Overview`, appuyer sur `RE-BUILD AND START` pour exécuter la tâche.
4. Si tout se passe bien, on peut stopper l'application.

## 4 Déploiement de `14-all4trees-backend`

Une fois que le backend est prêt à être redéployer, il suffit de canger la branche suivie dans `Information` et de faire un `RE-BUILD AND START`.

## 5 Déploiement de `14-all4trees-frontend`

Idem pour le frontend.