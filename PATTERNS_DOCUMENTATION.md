# Les 14 patterns (démo : `npm run demo`)
| Pattern | Catégorie | Problème résolu | Fichier (backend/src) | Utilisé par |
|---|---|---|---|---|
|Singleton|Création|Un seul pool Oracle|config/database.ts|toutes les requêtes|
|Factory|Création|Choisir la variante selon le type|patterns/creational.ts|création de cours|
|Abstract Factory|Création|Familles compatibles|patterns/creational.ts|création de cours|
|Builder|Création|Construire un cours par étapes|patterns/creational.ts|POST /courses|
|Prototype|Création|Dupliquer un cours|patterns/creational.ts|duplication|
|Adapter|Structure|Service externe incompatible|patterns/structural.ts|notifications|
|Composite|Structure|Cours/modules/leçons|patterns/structural.ts|progression|
|Facade|Structure|Simplifier l'inscription|facade.ts|POST /registrations|
|Bridge|Structure|Certificat indépendant du format|patterns/structural.ts|certificat|
|Decorator|Structure|Options dynamiques|patterns/structural.ts|POST /courses|
|Observer|Comportement|Réagir aux événements|patterns/behavioural.ts|notifications|
|Strategy|Comportement|Algorithmes de progression|patterns/behavioural.ts|GET /progress|
|State|Comportement|Transitions valides|patterns/behavioural.ts|inscriptions|
|Iterator|Comportement|Parcourir les leçons|patterns/behavioural.ts|GET /progress|
