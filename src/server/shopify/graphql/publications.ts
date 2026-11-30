export const GET_PUBLICATIONS_QUERY = `
  query GetPublications {
    publications(first: 10) {
      edges {
        node {
          id
          name
        }
      }
    }
  }
`;

// NOTE: publishablePublish takes its arguments directly (id, input),
// not wrapped in a single "input" object — confirm against the exact
// GraphQL error if this shape is wrong for the pinned API version.
export const PUBLISH_TO_ONLINE_STORE_MUTATION = `
  mutation PublishToOnlineStore($id: ID!, $input: [PublicationInput!]!) {
    publishablePublish(id: $id, input: $input) {
      userErrors {
        field
        message
      }
    }
  }
`;
