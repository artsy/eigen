import { createSavedSearchAlertMutation } from "__generated__/createSavedSearchAlertMutation.graphql"
import { SearchCriteriaAttributes } from "app/Components/ArtworkFilter/SavedSearch/types"
import { getRelayEnvironment } from "app/system/relay/defaultEnvironment"
import { commitMutation, graphql } from "react-relay"
import type { SavedSearchAlertFormValues } from "app/Scenes/SavedSearchAlert/SavedSearchAlertModel"

export const createSavedSearchAlert = (
  settings: SavedSearchAlertFormValues,
  attributes: SearchCriteriaAttributes
): Promise<createSavedSearchAlertMutation["response"]> => {
  const input = {
    settings,
    ...attributes,
  }

  return new Promise((resolve, reject) => {
    commitMutation<createSavedSearchAlertMutation>(getRelayEnvironment(), {
      mutation: graphql`
        mutation createSavedSearchAlertMutation($input: createAlertInput!) {
          createAlert(input: $input) {
            responseOrError {
              ... on CreateAlertSuccess {
                alert {
                  internalID
                  searchCriteriaID
                }
              }
            }
          }
        }
      `,
      variables: {
        input: input as { artistIDs: string[] }, // artistIDs is required in the input type
      },
      onCompleted: (response, errors) => {
        if (errors) {
          reject(errors)
        } else if (!response.createAlert?.responseOrError?.alert) {
          reject("Something went wrong")
        } else {
          resolve(response)
        }
      },
      onError: (error) => {
        reject(error)
      },
    })
  })
}
