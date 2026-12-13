import type { ApiDoc } from '../../../core/types';
import { displayDocs } from './display';
import { objectDocs } from './objects';
import { moduleDocs } from './modules';

/** all Solar2D API docs (loaded lazily by the extension) */
const docs: ApiDoc[] = [...displayDocs, ...objectDocs, ...moduleDocs];
export default docs;
