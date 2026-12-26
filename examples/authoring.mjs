import {CatalogBuilder,CatalogEditor,WritePlanner} from '../dist/index.js';
const base=new CatalogBuilder({id:'demo',specVersion:'0.3.0'}).title('Demo').description('Example').build();
const graph=new CatalogEditor(base)
  .setDocumentation({ownerKey:'catalog.json',key:'README.md',relation:'describedby',content:'# Demo\n'})
  .setDocumentation({ownerKey:'catalog.json',key:'AGENTS.md',relation:'agents',content:'# Agents\n'})
  .build();
const storage=new Map();for(const op of new WritePlanner().plan(graph).operations){if(op.kind==='put')storage.set(op.key,op.content);else storage.delete(op.key);}console.log([...storage.keys()]);
