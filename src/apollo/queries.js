// ── GraphQL queries ───────────────────────────────────────────────────────────

import { gql } from "@apollo/client";

export const RANDOM_RECIPE = gql`
  query RandomRecipe(
    $excludeIds: [ID]
    $daypart: String
    $source: String
    $maxMinutes: Int
    $rules: [String]
  ) {
    randomRecipe(
      excludeIds: $excludeIds
      daypart: $daypart
      source: $source
      maxMinutes: $maxMinutes
      rules: $rules
    ) {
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
    }
  }
`;
