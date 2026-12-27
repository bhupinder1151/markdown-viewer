// Importing remark-math's types adds the `inlineMath` node to mdast.
import type {} from 'remark-math'
import type { InlineMath } from 'mdast-util-math'

export type { Heading, Html, Nodes, Parent, PhrasingContent, Root } from 'mdast'
export type { InlineMath }
