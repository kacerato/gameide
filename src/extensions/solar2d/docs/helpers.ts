import type { ApiDoc, ApiParam, CompletionKind } from '../../../core/types';

const BASE = 'https://docs.coronalabs.com/api/';

/** parses "name:type?=default desc" shorthand into ApiParam */
function param(spec: string): ApiParam {
  const m = /^(\w+|\.\.\.)(\??):([^\s=]+)(?:=(\S+))?\s*(.*)$/.exec(spec.trim());
  if (!m) return { name: spec, type: 'any' };
  return { name: m[1], optional: !!m[2], type: m[3], default: m[4], description: m[5] || undefined };
}

function urlFor(name: string): string {
  const [lib, ...rest] = name.split(/[.:]/);
  if (name.includes(':')) {
    const type = lib;
    const member = rest.join('.');
    return `${BASE}type/${type}/${member}.html`;
  }
  if (!rest.length) return `${BASE}library/${lib}/index.html`;
  return `${BASE}library/${lib}/${rest.join('.')}.html`;
}

export interface FnOpts { params?: string[]; returns?: string; example?: string; overloads?: string[]; deprecated?: string; kind?: CompletionKind; url?: string; callback?: boolean }

export function fn(name: string, signature: string, description: string, o: FnOpts = {}): ApiDoc {
  const isMethod = name.includes(':');
  return {
    name,
    kind: o.kind ?? (isMethod ? 'method' : 'function'),
    signature,
    description,
    params: o.params?.map(param),
    returns: o.returns ? [{ type: o.returns.split(' ')[0], description: o.returns.split(' ').slice(1).join(' ') || undefined }] : undefined,
    example: o.example,
    overloads: o.overloads,
    deprecated: o.deprecated,
    isCallback: o.callback,
    url: o.url ?? urlFor(name),
  };
}

export function prop(name: string, type: string, description: string, kind: CompletionKind = 'property', example?: string): ApiDoc {
  const url = name.includes(':') || /^[A-Z]/.test(name) ? `${BASE}type/${name.split(/[.:]/)[0]}/${name.split(/[.:]/).pop()}.html` : urlFor(name);
  return { name, kind, signature: `${name}: ${type}`, description, example, url };
}

export function mod(name: string, description: string): ApiDoc {
  return { name, kind: 'module', description, url: urlFor(name) };
}

export function constant(name: string, description: string): ApiDoc {
  return { name, kind: 'constant', signature: name, description, url: urlFor(name) };
}

export function event(name: string, signature: string, description: string, example?: string): ApiDoc {
  return { name, kind: 'event', signature, description, example, isCallback: true, url: `${BASE}event/${name.split('.').pop()}/index.html` };
}
