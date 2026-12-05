export const LAYERS = {
  BOUNDARIES: "boundaries",
  ENQUETE: "enquete",
  INVENTORY_BIO: "inventaire_bio",
  INVENTORY_FOR: "inventaire_for",
  SATELLITE: "satellite",
  SEED: "seed",
  SEED_POINT: "seed_point",
  TOWNS: "towns",
  VILLAGES: "villages",
} as const;

export const LAYERS_WITH_CLUSTERS: string[] = [
  LAYERS.ENQUETE,
  LAYERS.INVENTORY_FOR,
  LAYERS.INVENTORY_BIO,
];

/**
 * Properties identifying an enquete feature across data reloads: the coordo
 * `featureKey` of its popup.
 *
 * When the calculation filters are applied, the backend recomputes the whole
 * layer and coordo replaces its data. An open popup must then find "its"
 * village again in the new data, and feature ids can't do that: they are the
 * row index of the recomputed data, so they shift as soon as a village drops
 * out. Each enquete feature is one group of the layer's `groupby`, so the
 * grouped columns identify it, and `groupby` keeps them on the feature under
 * their raw names.
 *
 * MUST stay in sync with the `groupby` of the enquete layer in
 * `backend/configs/all4trees_config.json`. A column missing here would match
 * several features; an extra one would match none and the popup would always
 * read "no household".
 */
export const ENQUETE_FEATURE_KEY = ["proj", "loc1", "loc2", "year"];
