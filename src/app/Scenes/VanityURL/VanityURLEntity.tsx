import { Flex, Spinner } from "@artsy/palette-mobile"
import { VanityURLEntityQuery } from "__generated__/VanityURLEntityQuery.graphql"
import { VanityURLEntity_fairOrPartner$data } from "__generated__/VanityURLEntity_fairOrPartner.graphql"
import { Fair, FairPlaceholder, FairScreen } from "app/Scenes/Fair/Fair"
import { PartnerContainer, PartnerSkeleton } from "app/Scenes/Partner/Partner"
import { getRelayEnvironment } from "app/system/relay/defaultEnvironment"
import { renderWithPlaceholder } from "app/utils/renderWithPlaceholder"
import { omit } from "lodash"
import { createFragmentContainer, graphql, QueryRenderer } from "react-relay"
import { VanityURLPossibleRedirect } from "./VanityURLPossibleRedirect"

export const VanityURLEntityScreenQuery = graphql`
  query VanityURLEntityQuery($id: String!) {
    vanityURLEntity(id: $id) {
      ...VanityURLEntity_fairOrPartner
    }
  }
`

interface EntityProps {
  originalSlug: string
  fairOrPartner: VanityURLEntity_fairOrPartner$data
  queryParams?: Record<string, unknown>
}

export const VanityURLEntity: React.FC<EntityProps> = ({
  fairOrPartner,
  originalSlug,
  queryParams,
}) => {
  // Because `__typename` is not allowed in fragments anymore, we need to check for the existance of `slug` or `id` in the fragment
  // https://github.com/facebook/relay/commit/ed53bb095ddd494092819884cb4f46df94b45b79#diff-4e3d961b12253787bd61506608bc366be34ab276c09690de7df17203de7581e8
  const isFair = fairOrPartner.__typename === "Fair" || "slug" in fairOrPartner
  const isPartner = fairOrPartner.__typename === "Partner" || "id" in fairOrPartner

  if (isFair) {
    return <Fair fair={fairOrPartner} />
  }
  if (isPartner) {
    return <PartnerContainer partner={fairOrPartner} />
  }

  return <VanityURLPossibleRedirect slug={originalSlug} queryParams={queryParams} />
}

const VanityURLEntityFragmentContainer = createFragmentContainer(VanityURLEntity, {
  fairOrPartner: graphql`
    fragment VanityURLEntity_fairOrPartner on VanityURLEntityType {
      __typename
      ... on Fair {
        slug
        ...Fair_fair
      }
      ... on Partner {
        id
        ...Partner_partner
      }
    }
  `,
})

interface RendererProps {
  entity?: "fair" | "partner" | "unknown"
  slugType?: "profileID" | "fairID"
  slug: string
  // The navigator spreads the matched route's params onto the component (and passes `route`
  // itself). `route.params` is exactly matchRoute's output — the query string merged with
  // `{ slug }` — with no component/navigation props mixed in, so it's the clean source to
  // forward from. Optional because tests render this component directly without a navigator.
  route?: { params?: Record<string, unknown> }
}

export const VanityURLEntityRenderer: React.FC<RendererProps> = (props) => {
  const { entity, slugType, slug } = props
  // Read the deeplink's query params from the route's own params rather than the whole props
  // bag, so component/navigation props added later can't leak into the token-bearing probe.
  // Falls back to props for direct (non-navigator) renders in tests.
  const queryParams = omit(props.route?.params ?? props, ["entity", "slugType", "slug"])

  // Guard against a missing slug: the query declares `$id: String!`, so running the
  // QueryRenderer with a null/undefined slug throws a GraphQL non-null variable error.
  if (!slug) {
    return <VanityURLPossibleRedirect slug={slug} queryParams={queryParams} />
  }

  if (slugType === "fairID") {
    return <FairScreen fairID={slug} />
  } else if (!entity && !slugType) {
    return <VanityURLPossibleRedirect slug={slug} queryParams={queryParams} />
  } else {
    return (
      <QueryRenderer<VanityURLEntityQuery>
        environment={getRelayEnvironment()}
        query={VanityURLEntityScreenQuery}
        variables={{ id: slug }}
        render={renderWithPlaceholder({
          showNotFoundView: false,
          renderFallback: () => <VanityURLPossibleRedirect slug={slug} queryParams={queryParams} />,
          renderPlaceholder: () => {
            switch (entity) {
              case "fair":
                return <FairPlaceholder />
              case "partner":
                return <PartnerSkeleton />
              default:
                return (
                  <Flex
                    style={{ flex: 1 }}
                    flexDirection="row"
                    alignItems="center"
                    justifyContent="center"
                    testID="LoadingSpinner"
                  >
                    <Spinner />
                  </Flex>
                )
            }
          },
          render: (relayProps: any) => {
            return (
              <VanityURLEntityFragmentContainer
                fairOrPartner={relayProps.vanityURLEntity}
                originalSlug={slug}
                queryParams={queryParams}
              />
            )
          },
        })}
      />
    )
  }
}
