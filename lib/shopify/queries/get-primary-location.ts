export const PRIMARY_LOCATION_QUERY = `
  query PrimaryLocation {
    locations(first: 1) {
      edges {
        node {
          id
        }
      }
    }
  }
`;