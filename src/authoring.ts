import { clone, compare, fail, isObject, str, PortolanError } from './types.js';
import type { JsonObject, JsonValue } from './types.js';
export const SUPPORTED_SPEC_VERSION = '0.3.0';
export const PORTOLAN_SCHEMA_URI = 'https://schemas.portolan-sdi.org/portolan/v0.3.0/schema.json';
export { PortolanError as AuthoringError };
export interface ManagedDocument { key:string; document:JsonObject; parentKey?:string|null; relation?:string; linkTitle?:string|null }
export interface DocumentationEntry { ownerKey:string; key:string; relation:string; content:string; mediaType?:string }
export class CatalogGraph {
  readonly documents: readonly ManagedDocument[]; readonly documentation: readonly DocumentationEntry[];
  constructor(readonly specVersion:string, documents:readonly ManagedDocument[], documentation:readonly DocumentationEntry[] = []) { this.documents=clone(documents); this.documentation=clone(documentation); }
  static fromDict(v:JsonObject):CatalogGraph {
    if(typeof v.spec_version !== 'string'||!Array.isArray(v.documents)|| (v.documentation!==undefined&&!Array.isArray(v.documentation))) return fail('INVALID_REQUEST','Invalid graph');
    const docs=v.documents.map(d=>{if(!isObject(d)||typeof d.key!=='string'||!isObject(d.document)|| (d.parent_key!=null&&typeof d.parent_key!=='string')||(d.relation!==undefined&&typeof d.relation!=='string')||(d.link_title!=null&&typeof d.link_title!=='string')) return fail('INVALID_REQUEST','Invalid document'); return {key:d.key,document:d.document,parentKey:str(d.parent_key),relation:str(d.relation)??'child',linkTitle:str(d.link_title)};});
    const documentation=(v.documentation??[] as JsonValue[]) as JsonValue[];
    return new CatalogGraph(v.spec_version,docs,documentation.map(d=>{if(!isObject(d)||typeof d.owner_key!=='string'||typeof d.key!=='string'||typeof d.rel!=='string'||typeof d.content!=='string'||(d.media_type!==undefined&&typeof d.media_type!=='string')) return fail('INVALID_REQUEST','Invalid documentation');return {ownerKey:d.owner_key,key:d.key,relation:d.rel,content:d.content,mediaType:str(d.media_type)??'text/markdown'};}));
  }
}
export class CatalogBuilder {
  private fields:JsonObject={}; private extras:JsonObject={};
  constructor(private readonly options:{id:string;specVersion:string}){}
  title(v:string):this {this.fields.title=v;return this;}
  description(v:string):this {this.fields.description=v;return this;}
  extraFields(v:JsonObject):this {this.extras=clone(v);return this;}
  build():CatalogGraph{return new CatalogGraph(this.options.specVersion,[{key:'catalog.json',document:{type:'Catalog',stac_version:'1.1.0',id:this.options.id,title:null,description:null,...this.fields,...this.extras}}]);}
}
export class CatalogEditor {
  private docs:Map<string,ManagedDocument>; private documentation:Map<string,DocumentationEntry>;
  constructor(private readonly graph:CatalogGraph){this.docs=new Map(graph.documents.map(d=>[d.key,clone(d)]));this.documentation=new Map(graph.documentation.map(d=>[d.key,clone(d)]));}
  private get(key:string):ManagedDocument{return this.docs.get(key)??fail('INVALID_REQUEST','Unknown document');}
  setField(key:string,field:string,value:JsonValue):this {Object.defineProperty(this.get(key).document,field,{value:clone(value),enumerable:true,writable:true,configurable:true});return this;}
  addDocument(d:ManagedDocument):this {if(this.docs.has(d.key)||this.documentation.has(d.key))fail('DUPLICATE_OUTPUT_KEY','Duplicate key');this.docs.set(d.key,clone(d));return this;}
  removeDocument(key:string):this {if(key==='catalog.json')fail('MISSING_REQUIRED_METADATA','Root required');this.get(key);const removed=new Set([key]);let n=0;while(n!==removed.size){n=removed.size;for(const d of this.docs.values())if(d.parentKey&&removed.has(d.parentKey))removed.add(d.key);}for(const k of removed)this.docs.delete(k);for(const [k,d] of this.documentation)if(removed.has(d.ownerKey))this.documentation.delete(k);return this;}
  setDocumentation(d:DocumentationEntry):this {if(!this.docs.has(d.ownerKey))fail('MISSING_REQUIRED_METADATA','Unknown owner');if(this.docs.has(d.key))fail('DUPLICATE_OUTPUT_KEY','Duplicate key');this.documentation.set(d.key,clone(d));return this;}
  removeDocumentation(key:string):this {if(!this.documentation.delete(key))fail('INVALID_REQUEST','Unknown documentation');return this;}
  setAsset(key:string,assetKey:string,value:JsonObject):this {const d=this.get(key).document;const a=d.assets??{};if(!isObject(a))return fail('WRITE_ERROR','Invalid assets');Object.defineProperty(a,assetKey,{value:clone(value),enumerable:true,writable:true,configurable:true});d.assets=a;return this;}
  removeAsset(key:string,assetKey:string):this {const a=this.get(key).document.assets;if(!isObject(a)||!Object.hasOwn(a,assetKey))return fail('INVALID_REQUEST','Unknown asset');delete a[assetKey];return this;}
  build():CatalogGraph{return new CatalogGraph(this.graph.specVersion,[...this.docs.values()],[...this.documentation.values()]);}
}
export type PutOperation={readonly kind:'put';readonly key:string;readonly content:Uint8Array};
export type DeleteOperation={readonly kind:'delete';readonly key:string;readonly content:Uint8Array};
export interface WritePlan {readonly specVersion:string;readonly operations:readonly (PutOperation|DeleteOperation)[]}
export interface WriteOptions {priorManagedKeys?:readonly string[];keyPrefix?:string}
const safe=(k:string)=>!!k&&!k.includes('\\')&&!k.includes('\0')&&k.split('/').every(p=>p!==''&&p!=='.'&&p!=='..');
const relative=(a:string,b:string)=>{const x=a.split('/').slice(0,-1),y=b.split('/');while(x.length&&x[0]===y[0]){x.shift();y.shift();}return [...x.map(()=> '..'),...y].join('/');};
function canonical(v:JsonValue):string {if(Array.isArray(v))return '['+v.map(canonical).join(',')+']';if(isObject(v))return '{'+Object.keys(v).sort(compare).map(k=>JSON.stringify(k)+':'+canonical(v[k]!)).join(',')+'}';if(typeof v==='bigint')return v.toString();if(typeof v==='number'&&!Number.isFinite(v))return fail('WRITE_ERROR','Nonfinite number');const s=JSON.stringify(v);if(s===undefined)return fail('WRITE_ERROR','Invalid JSON value');return s;}
export function serializeDocument(d:JsonObject):Uint8Array {try{return new TextEncoder().encode(canonical(d)+'\n');}catch(e){return fail('WRITE_ERROR',String(e));}}
const links=(d:JsonObject):JsonObject[]=>{if(d.links==null)return [];if(!Array.isArray(d.links)||!d.links.every(isObject))return fail('WRITE_ERROR','Invalid links');return d.links;};
const link=(rel:string,href:string,type='application/json',title?:string):JsonObject=>({rel,href,type,...(title?{title}:{})});
const managedTarget=(owner:string,href:string):string|null=>{if(/^[a-z][a-z0-9+.-]*:/i.test(href)||href.startsWith('/'))return null;const parts=[...owner.split('/').slice(0,-1),...href.split('/')],out:string[]=[];for(const part of parts){if(!part||part==='.')continue;if(part==='..')out.pop();else out.push(part);}return out.join('/');};
const unmanagedLinks=(entry:ManagedDocument,managed:Set<string>):JsonObject[]=>links(entry.document).filter(value=>{const relation=str(value.rel),href=str(value.href);if(['self','root','parent','collection'].includes(relation??''))return false;if((relation==='child'||relation==='item')&&href&&managedTarget(entry.key,href) && managed.has(managedTarget(entry.key,href)!))return false;return true;});
function requirePublicationDocumentation(graph:CatalogGraph):void {
  const byOwner=new Map<string,Map<string,DocumentationEntry>>();
  for(const entry of graph.documentation){const owned=byOwner.get(entry.ownerKey)??new Map<string,DocumentationEntry>();owned.set(entry.key,entry);byOwner.set(entry.ownerKey,owned);}
  for(const owner of graph.documents){
    if(!['Catalog','Collection'].includes(String(owner.document.type)))continue;
    const parts=owner.key.split('/');parts.pop();const prefix=parts.length?parts.join('/')+'/':'';
    const owned=byOwner.get(owner.key)??new Map<string,DocumentationEntry>();
    const expected:[string,string,string][]=[
      [prefix+'README.md','describedby','README.md'],
      [prefix+'AGENTS.md','agents','AGENTS.md'],
    ];
    for(const [key,relation,name] of expected){const entry=owned.get(key)??fail('MISSING_REQUIRED_METADATA',name+' is required beside '+owner.key);if(entry.relation!==relation||(entry.mediaType??'text/markdown')!=='text/markdown')fail('MISSING_REQUIRED_METADATA',name+' has invalid link metadata');}
    const readme=owned.get(prefix+'README.md')!.content;
    if(!readme.trim()||!/^#{1,6}\s+\S/m.test(readme))fail('MISSING_REQUIRED_METADATA','README.md requires a Markdown title');
  }
}
export class WritePlanner {
  plan(graph:CatalogGraph,options:WriteOptions={}):WritePlan {
    if(graph.specVersion!==SUPPORTED_SPEC_VERSION)fail('UNSUPPORTED_SPEC_VERSION','Unsupported spec');
    const docs=clone([...graph.documents]);const keys=[...docs.map(d=>d.key),...graph.documentation.map(d=>d.key)];
    if(new Set(keys).size!==keys.length)fail('DUPLICATE_OUTPUT_KEY','Duplicate key');
    const prefix=options.keyPrefix??'', prior=options.priorManagedKeys??[];
    if([...keys,...prior,...(prefix?[prefix]:[])].some(k=>!safe(k)))fail('INVALID_OUTPUT_PATH','Unsafe key');
    const by=new Map(docs.map(d=>[d.key,d]));if(by.get('catalog.json')?.document.type!=='Catalog')fail('MISSING_REQUIRED_METADATA','Root required');
    for(const e of docs){const d=e.document;const fields=['type','stac_version','id',...(d.type==='Feature'?['collection','properties']:['title','description'])];if(!['Catalog','Collection','Feature'].includes(String(d.type))||fields.some(k=>d[k]==null||d[k]===''))fail('MISSING_REQUIRED_METADATA','Missing metadata');if(e.parentKey&&!by.has(e.parentKey))fail('MISSING_REQUIRED_METADATA','Missing parent');if(!['child','item'].includes(e.relation??'child'))fail('INVALID_REQUEST','Invalid relation');}
    for(const e of docs){if(e.key==='catalog.json')continue;const parentKey=e.parentKey;if(!parentKey)throw new PortolanError('INVALID_REQUEST','Disconnected document');const seen=new Set<string>([e.key]);let parent:string=parentKey;while(parent!=='catalog.json'){if(seen.has(parent))throw new PortolanError('INVALID_REQUEST','Cyclic document graph');seen.add(parent);const value=by.get(parent);const next=value?.parentKey;if(!next)throw new PortolanError('INVALID_REQUEST','Disconnected document');parent=next;}}
    for(const e of graph.documentation)if(!by.has(e.ownerKey))fail('MISSING_REQUIRED_METADATA','Missing owner');
    requirePublicationDocumentation(graph);
    const managed=new Set(by.keys());for(const e of docs)e.document.links=unmanagedLinks(e,managed);
    for(const e of docs){const d=e.document;const ext=Array.isArray(d.stac_extensions)?d.stac_extensions:[];if(!ext.includes(PORTOLAN_SCHEMA_URI))ext.push(PORTOLAN_SCHEMA_URI);d.stac_extensions=ext;const l=links(d);l.push(link('self',e.key.split('/').at(-1)!));l.push(link('root',relative(e.key,'catalog.json')));d.links=l;if(e.parentKey){const p=by.get(e.parentKey)!;l.push(link('parent',relative(e.key,p.key)));const title=e.linkTitle||str(d.type==='Feature'&&isObject(d.properties)?d.properties.title:d.title);if(!title)return fail('MISSING_REQUIRED_METADATA','Missing link title');const pl=links(p.document);pl.push(link(e.relation??'child',relative(p.key,e.key),e.relation==='item'?'application/geo+json':'application/json',title));p.document.links=pl;if(d.type==='Feature'&&p.document.type==='Collection')l.push(link('collection',relative(e.key,p.key)));}}
    for(const e of graph.documentation){const d=by.get(e.ownerKey)!.document;const href=relative(e.ownerKey,e.key);const l=links(d).filter(value=>value.rel!==e.relation||value.href!==href);l.push(link(e.relation,href,e.mediaType??'text/markdown'));d.links=l;}
    const key=(k:string)=>prefix?prefix+'/'+k:k;const ops:(PutOperation|DeleteOperation)[]=[];
    for(const e of docs){const unique=new Map<string,JsonObject>();for(const l of links(e.document)){if(typeof l.rel!=='string'||typeof l.href!=='string')fail('WRITE_ERROR','Invalid link');const k=JSON.stringify([l.rel,l.href]);if(!unique.has(k))unique.set(k,l);}e.document.links=[...unique.values()].sort((a,b)=>compare(String(a.rel),String(b.rel))||compare(String(a.href),String(b.href)));ops.push({kind:'put',key:key(e.key),content:serializeDocument(e.document)});}
    for(const e of graph.documentation)ops.push({kind:'put',key:key(e.key),content:new TextEncoder().encode(e.content)});
    const target=new Set(ops.map(o=>o.key));for(const k of new Set(prior))if(!target.has(k))ops.push({kind:'delete',key:k,content:new Uint8Array()});return {specVersion:graph.specVersion,operations:ops.sort((a,b)=>compare(a.key,b.key))};
  }
}
