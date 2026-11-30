/** A GraphQL connection queried through `edges`. */
export interface Edges<Node> {
  edges: { node: Node }[];
}

export function nodesOf<Node>({ edges }: Edges<Node>): Node[] {
  return edges.map(({ node }) => node);
}
