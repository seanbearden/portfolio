import type { NodeId } from "./graph";

type Spots = Record<NodeId, readonly [col: number, row: number]>;
/** Grid cells: left to right on wide screens, top to bottom on phones. */
export const WIDE: Spots = { __start__: [0, 0], retrieve: [1, 0], draft: [2, 0], verify: [3, 0], nothing_found: [2, 1], __end__: [4, 0] };
export const TALL: Spots = { __start__: [0, 0], retrieve: [0, 1], draft: [0, 2], verify: [0, 3], nothing_found: [1, 2], __end__: [0, 4] };
