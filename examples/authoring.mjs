import {CatalogBuilder,WritePlanner} from '../dist/index.js';
const graph=new CatalogBuilder({id:'demo',specVersion:'0.3.0'}).title('Demo').description('Example').build();
const storage=new Map();for(const op of new WritePlanner().plan(graph).operations){if(op.kind==='put')storage.set(op.key,op.content);else storage.delete(op.key);}console.log([...storage.keys()]);
