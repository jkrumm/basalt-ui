// Fixture: import-bypass/tree
// @invalid
import { createTree } from '@headless-tree/core'
// @invalid
import { useTree } from '@headless-tree/react'
// @invalid
import { Tree as Arborist } from 'react-arborist'
// @invalid
import { UncontrolledTreeEnvironment } from 'react-complex-tree'
// @valid
import { Tree, treePrefs } from 'basalt-ui/ui/tree'
// @valid
import { useTreeLookalike } from 'tree-lookalike'
