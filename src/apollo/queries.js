// ── GraphQL queries ───────────────────────────────────────────────────────────

import { gql } from "@apollo/client";

// Everything a dish card, the recipe screen and the Originals collection read.
// One list, so a spin result and a collected Original have the same shape.
const RECIPE_FIELDS = `
  id
  name
  description
  image
  ingredients
  instructions
  recipeYield
  category
  cuisine
  sourceUrl
  saveCount
  sharerFirstName
  potluckOriginal {
    slug
    url
  }
  ingredientGroups {
    label
    startIndex
  }
  diet {
    vegetarian
    vegan
    glutenFree
    dairyFree
  }
  times {
    cook {
      hours
      minutes
    }
    prep {
      hours
      minutes
    }
    total {
      hours
      minutes
    }
  }
`;

export const RANDOM_RECIPE = gql`
  query RandomRecipe(
    $excludeIds: [ID]
    $daypart: String
    $source: String
    $maxMinutes: Int
    $rules: [String]
    $luck: String
    $collector: Boolean
    $foundOriginals: [String]
  ) {
    randomRecipe(
      excludeIds: $excludeIds
      daypart: $daypart
      source: $source
      maxMinutes: $maxMinutes
      rules: $rules
      luck: $luck
      collector: $collector
      foundOriginals: $foundOriginals
    ) {
      ${RECIPE_FIELDS}
    }
  }
`;

// The full set of Savor Originals, for the collection's "n / total" (it grows
// as Originals are added on getsavor.recipes) and the dev-only forced jackpot.
export const POTLUCK_ORIGINALS = gql`
  query PotluckOriginals {
    potluckOriginals {
      ${RECIPE_FIELDS}
    }
  }
`;
